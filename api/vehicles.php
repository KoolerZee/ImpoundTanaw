<?php
declare(strict_types=1);

require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

$user = requireAuth();
$pdo = getDbConnection();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

switch ($method) {
    case 'GET':
        if (isset($_GET['id'])) {
            $id = (int) $_GET['id'];
            $summary = computeVehicleFeeSummary($pdo, $id);
            if ($summary === null) {
                sendJson(404, ['error' => 'Vehicle not found']);
            }
            sendJson(200, $summary);
        }

        $search = trim((string) ($_GET['search'] ?? ''));
        $status = trim((string) ($_GET['status'] ?? ''));
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 20)));
        $offset = ($page - 1) * $perPage;

        $where = [];
        $params = [];

        if ($search !== '') {
            $where[] = '(v.plate_number LIKE ? OR v.vehicle_type LIKE ?)';
            $like = '%' . $search . '%';
            $params[] = $like;
            $params[] = $like;
        }

        if ($status !== '' && in_array($status, ['impounded', 'paid', 'released'], true)) {
            $where[] = 'v.status = ?';
            $params[] = $status;
        }

        $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

        $countStmt = $pdo->prepare("SELECT COUNT(*) AS total FROM impounded_vehicles v {$whereSql}");
        $countStmt->execute($params);
        $totalRecords = (int) ($countStmt->fetch()['total'] ?? 0);

        $sql = "SELECT v.id, v.officer_id, v.plate_number, v.vehicle_type, v.daily_rate,
                       v.date_in, v.status, v.created_at,
                       COALESCE(SUM(vl.fine_amount), 0) AS fines_total
                FROM impounded_vehicles v
                LEFT JOIN violations vl ON vl.vehicle_id = v.id
                {$whereSql}
                GROUP BY v.id
                ORDER BY v.id DESC
                LIMIT ? OFFSET ?";

        $stmt = $pdo->prepare($sql);
        foreach ($params as $index => $param) {
            $stmt->bindValue($index + 1, $param);
        }
        $stmt->bindValue(count($params) + 1, $perPage, PDO::PARAM_INT);
        $stmt->bindValue(count($params) + 2, $offset, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll();

        $today = new DateTimeImmutable('today');
        foreach ($rows as &$row) {
            $dateIn = new DateTimeImmutable($row['date_in']);
            $diffDays = (int) $dateIn->diff($today)->format('%r%a');
            $daysHeld = max(1, $diffDays + 1);
            $storageFee = round($daysHeld * (float) $row['daily_rate'], 2);
            $finesTotal = round((float) $row['fines_total'], 2);

            $row['days_held'] = $daysHeld;
            $row['storage_fee'] = $storageFee;
            $row['fines_total'] = $finesTotal;
            $row['total_due'] = round($storageFee + $finesTotal, 2);
        }
        unset($row);

        sendJson(200, [
            'data' => $rows,
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $totalRecords,
                'total_pages' => (int) ceil($totalRecords / $perPage),
            ],
        ]);
        break;

    case 'POST':
        requireRole($user, ['impound_officer']);
        $data = getJsonInput();

        $plateNumber = strtoupper(trim((string) ($data['plate_number'] ?? '')));
        $vehicleType = strtolower(trim((string) ($data['vehicle_type'] ?? '')));
        $dateIn = trim((string) ($data['date_in'] ?? ''));
        $dailyRate = isset($data['daily_rate']) ? (float) $data['daily_rate'] : 50.00;

        if ($plateNumber === '' || !in_array($vehicleType, ['motorcycle', 'tricycle'], true) || $dateIn === '') {
            sendJson(400, ['error' => 'plate_number, valid vehicle_type (motorcycle|tricycle), and date_in are required']);
        }
        if ($dailyRate <= 0) {
            sendJson(400, ['error' => 'daily_rate must be greater than 0']);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO impounded_vehicles (officer_id, plate_number, vehicle_type, daily_rate, date_in, status)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([(int) $user['id'], $plateNumber, $vehicleType, $dailyRate, $dateIn, 'impounded']);
        $newId = (int) $pdo->lastInsertId();

        sendJson(201, [
            'message' => 'Impounded vehicle recorded',
            'id' => $newId,
            'summary' => computeVehicleFeeSummary($pdo, $newId),
        ]);
        break;

    case 'PUT':
        requireRole($user, ['impound_officer']);
        $data = getJsonInput();
        $id = (int) ($data['id'] ?? $_GET['id'] ?? 0);
        if ($id <= 0) {
            sendJson(400, ['error' => 'Valid vehicle id is required']);
        }

        $existing = $pdo->prepare('SELECT id, status FROM impounded_vehicles WHERE id = ?');
        $existing->execute([$id]);
        $current = $existing->fetch();
        if (!$current) {
            sendJson(404, ['error' => 'Vehicle not found']);
        }
        if ($current['status'] === 'released') {
            sendJson(409, ['error' => 'Rule violation: cannot modify an already released vehicle']);
        }

        $plateNumber = strtoupper(trim((string) ($data['plate_number'] ?? '')));
        $vehicleType = strtolower(trim((string) ($data['vehicle_type'] ?? '')));
        $dateIn = trim((string) ($data['date_in'] ?? ''));
        $dailyRate = (float) ($data['daily_rate'] ?? 50.00);

        if ($plateNumber === '' || !in_array($vehicleType, ['motorcycle', 'tricycle'], true) || $dateIn === '') {
            sendJson(400, ['error' => 'plate_number, valid vehicle_type, and date_in are required']);
        }

        $stmt = $pdo->prepare(
            'UPDATE impounded_vehicles
             SET plate_number = ?, vehicle_type = ?, daily_rate = ?, date_in = ?
             WHERE id = ?'
        );
        $stmt->execute([$plateNumber, $vehicleType, $dailyRate, $dateIn, $id]);

        sendJson(200, [
            'message' => 'Vehicle updated',
            'summary' => computeVehicleFeeSummary($pdo, $id),
        ]);
        break;

    case 'DELETE':
        requireRole($user, ['impound_officer']);
        $id = (int) ($_GET['id'] ?? (getJsonInput()['id'] ?? 0));
        if ($id <= 0) {
            sendJson(400, ['error' => 'Valid vehicle id is required']);
        }

        $check = $pdo->prepare('SELECT status FROM impounded_vehicles WHERE id = ?');
        $check->execute([$id]);
        $row = $check->fetch();
        if (!$row) {
            sendJson(404, ['error' => 'Vehicle not found']);
        }
        if ($row['status'] === 'released') {
            sendJson(409, ['error' => 'Rule violation: released vehicles cannot be deleted']);
        }

        $stmt = $pdo->prepare('DELETE FROM impounded_vehicles WHERE id = ?');
        $stmt->execute([$id]);

        sendJson(200, ['message' => 'Vehicle deleted', 'id' => $id]);
        break;

    default:
        sendJson(405, ['error' => 'Method not allowed']);
}