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
        if (isset($_GET['vehicle_id'])) {
            $vehicleId = (int) $_GET['vehicle_id'];
            $stmt = $pdo->prepare(
                'SELECT id, vehicle_id, violation_name, fine_amount, date_recorded
                 FROM violations
                 WHERE vehicle_id = ?
                 ORDER BY id DESC'
            );
            $stmt->execute([$vehicleId]);
            sendJson(200, ['data' => $stmt->fetchAll()]);
        }

        $stmt = $pdo->query(
            'SELECT vl.id, vl.vehicle_id, v.plate_number, vl.violation_name, vl.fine_amount, vl.date_recorded
             FROM violations vl
             JOIN impounded_vehicles v ON v.id = vl.vehicle_id
             ORDER BY vl.id DESC'
        );
        sendJson(200, ['data' => $stmt->fetchAll()]);
        break;

    case 'POST':
        requireRole($user, ['impound_officer']);
        $data = getJsonInput();

        $vehicleId = (int) ($data['vehicle_id'] ?? 0);
        $violationName = trim((string) ($data['violation_name'] ?? ''));
        $fineAmount = (float) ($data['fine_amount'] ?? -1);
        $dateRecorded = trim((string) ($data['date_recorded'] ?? date('Y-m-d')));

        if ($vehicleId <= 0 || $violationName === '' || $fineAmount < 0) {
            sendJson(400, ['error' => 'vehicle_id, violation_name, and non-negative fine_amount are required']);
        }

        $vStmt = $pdo->prepare('SELECT id, status FROM impounded_vehicles WHERE id = ?');
        $vStmt->execute([$vehicleId]);
        $vehicle = $vStmt->fetch();
        if (!$vehicle) {
            sendJson(404, ['error' => 'Referenced vehicle not found']);
        }
        if ($vehicle['status'] === 'released') {
            sendJson(409, ['error' => 'Rule violation: cannot add violations to a released vehicle']);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO violations (vehicle_id, violation_name, fine_amount, date_recorded)
             VALUES (?, ?, ?, ?)'
        );
        $stmt->execute([$vehicleId, $violationName, round($fineAmount, 2), $dateRecorded]);
        $id = (int) $pdo->lastInsertId();

        sendJson(201, [
            'message' => 'Violation recorded',
            'id' => $id,
            'updated_fees' => computeVehicleFeeSummary($pdo, $vehicleId),
        ]);
        break;

    case 'PUT':
        requireRole($user, ['impound_officer']);
        $data = getJsonInput();
        $id = (int) ($data['id'] ?? $_GET['id'] ?? 0);
        $violationName = trim((string) ($data['violation_name'] ?? ''));
        $fineAmount = (float) ($data['fine_amount'] ?? -1);
        $dateRecorded = trim((string) ($data['date_recorded'] ?? ''));

        if ($id <= 0 || $violationName === '' || $fineAmount < 0 || $dateRecorded === '') {
            sendJson(400, ['error' => 'id, violation_name, fine_amount, and date_recorded are required']);
        }

        $stmt = $pdo->prepare(
            'UPDATE violations
             SET violation_name = ?, fine_amount = ?, date_recorded = ?
             WHERE id = ?'
        );
        $stmt->execute([$violationName, round($fineAmount, 2), $dateRecorded, $id]);
        if ($stmt->rowCount() === 0) {
            sendJson(404, ['error' => 'Violation not found']);
        }

        sendJson(200, ['message' => 'Violation updated', 'id' => $id]);
        break;

    case 'DELETE':
        requireRole($user, ['impound_officer']);
        $id = (int) ($_GET['id'] ?? (getJsonInput()['id'] ?? 0));
        if ($id <= 0) {
            sendJson(400, ['error' => 'Valid violation id is required']);
        }

        $stmt = $pdo->prepare('DELETE FROM violations WHERE id = ?');
        $stmt->execute([$id]);
        if ($stmt->rowCount() === 0) {
            sendJson(404, ['error' => 'Violation not found']);
        }

        sendJson(200, ['message' => 'Violation deleted', 'id' => $id]);
        break;

    default:
        sendJson(405, ['error' => 'Method not allowed']);
}