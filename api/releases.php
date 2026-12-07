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
            $summary = computeVehicleFeeSummary($pdo, $vehicleId);
            if ($summary === null) {
                sendJson(404, ['error' => 'Vehicle not found']);
            }

            $relStmt = $pdo->prepare('SELECT * FROM releases WHERE vehicle_id = ?');
            $relStmt->execute([$vehicleId]);
            $release = $relStmt->fetch() ?: null;

            sendJson(200, [
                'fee_breakdown' => $summary,
                'release_record' => $release,
            ]);
        }

        $stmt = $pdo->query(
            'SELECT r.id, r.vehicle_id, v.plate_number, v.vehicle_type,
                    r.cashier_id, u.full_name AS cashier_name,
                    r.storage_fee, r.fines_total, r.total_paid,
                    r.payment_status, r.release_date
             FROM releases r
             JOIN impounded_vehicles v ON v.id = r.vehicle_id
             JOIN users u ON u.id = r.cashier_id
             ORDER BY r.id DESC'
        );
        sendJson(200, ['data' => $stmt->fetchAll()]);
        break;

    case 'POST':
        requireRole($user, ['cashier']);
        $data = getJsonInput();

        $vehicleId = (int) ($data['vehicle_id'] ?? 0);
        $paymentStatus = ($data['payment_status'] ?? 'unpaid') === 'paid' ? 'paid' : 'unpaid';
        $amountPaid = round((float) ($data['total_paid'] ?? 0), 2);
        $markReleased = !empty($data['release_now']);

        if ($vehicleId <= 0) {
            sendJson(400, ['error' => 'Valid vehicle_id is required']);
        }

        $summary = computeVehicleFeeSummary($pdo, $vehicleId);
        if ($summary === null) {
            sendJson(404, ['error' => 'Impounded vehicle not found']);
        }

        if ($paymentStatus === 'paid' && $amountPaid < $summary['total_due']) {
            sendJson(409, [
                'error' => 'Rule violation: payment cannot be marked paid when amount is less than total due',
                'computed_total_due' => $summary['total_due'],
                'submitted_total_paid' => $amountPaid,
            ]);
        }

        $releaseDate = null;
        if ($markReleased) {
            $checkRelease = validateReleaseEligibility($pdo, $vehicleId, [
                'payment_status' => $paymentStatus,
                'total_paid' => $amountPaid,
            ]);
            if ($checkRelease !== null) {
                [$code, $msg] = $checkRelease;
                sendJson($code, ['error' => $msg, 'computed_total_due' => $summary['total_due']]);
            }
            $releaseDate = date('Y-m-d');
        }

        $pdo->beginTransaction();
        try {
            $upsert = $pdo->prepare(
                'INSERT INTO releases (vehicle_id, cashier_id, storage_fee, fines_total, total_paid, payment_status, release_date)
                 VALUES (?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                   cashier_id = VALUES(cashier_id),
                   storage_fee = VALUES(storage_fee),
                   fines_total = VALUES(fines_total),
                   total_paid = VALUES(total_paid),
                   payment_status = VALUES(payment_status),
                   release_date = COALESCE(VALUES(release_date), release_date)'
            );
            $upsert->execute([
                $vehicleId,
                (int) $user['id'],
                $summary['storage_fee'],
                $summary['fines_total'],
                $amountPaid,
                $paymentStatus,
                $releaseDate,
            ]);

            if ($markReleased) {
                $updVehicle = $pdo->prepare('UPDATE impounded_vehicles SET status = ? WHERE id = ?');
                $updVehicle->execute(['released', $vehicleId]);
            } elseif ($paymentStatus === 'paid') {
                $updVehicle = $pdo->prepare('UPDATE impounded_vehicles SET status = ? WHERE id = ? AND status != ?');
                $updVehicle->execute(['paid', $vehicleId, 'released']);
            }

            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            sendJson(500, ['error' => 'Failed to save release/payment record']);
        }

        sendJson(201, [
            'message' => $markReleased ? 'Payment verified and vehicle released' : 'Payment record saved',
            'fee_breakdown' => $summary,
            'release_date' => $releaseDate,
        ]);
        break;

    case 'PUT':
        requireRole($user, ['cashier']);
        $data = getJsonInput();
        $id = (int) ($data['id'] ?? $_GET['id'] ?? 0);
        if ($id <= 0) {
            sendJson(400, ['error' => 'Valid release id is required']);
        }

        $stmt = $pdo->prepare('SELECT * FROM releases WHERE id = ?');
        $stmt->execute([$id]);
        $existing = $stmt->fetch();
        if (!$existing) {
            sendJson(404, ['error' => 'Release record not found']);
        }

        $vehicleId = (int) $existing['vehicle_id'];
        $summary = computeVehicleFeeSummary($pdo, $vehicleId);

        $paymentStatus = isset($data['payment_status'])
            ? (($data['payment_status'] === 'paid') ? 'paid' : 'unpaid')
            : $existing['payment_status'];
        $totalPaid = isset($data['total_paid'])
            ? round((float) $data['total_paid'], 2)
            : (float) $existing['total_paid'];
        $releaseRequested = !empty($data['release_now']) || ($data['status'] ?? '') === 'released';

        $releaseDate = $existing['release_date'];
        if ($releaseRequested) {
            $violation = validateReleaseEligibility($pdo, $vehicleId, [
                'payment_status' => $paymentStatus,
                'total_paid' => $totalPaid,
            ]);
            if ($violation !== null) {
                [$code, $msg] = $violation;
                sendJson($code, [
                    'error' => $msg,
                    'computed_total_due' => $summary['total_due'],
                ]);
            }
            $releaseDate = $releaseDate ?: date('Y-m-d');
        }

        $pdo->beginTransaction();
        try {
            $upd = $pdo->prepare(
                'UPDATE releases
                 SET cashier_id = ?, storage_fee = ?, fines_total = ?, total_paid = ?, payment_status = ?, release_date = ?
                 WHERE id = ?'
            );
            $upd->execute([
                (int) $user['id'],
                $summary['storage_fee'],
                $summary['fines_total'],
                $totalPaid,
                $paymentStatus,
                $releaseDate,
                $id,
            ]);

            if ($releaseRequested) {
                $vUpd = $pdo->prepare('UPDATE impounded_vehicles SET status = ? WHERE id = ?');
                $vUpd->execute(['released', $vehicleId]);
            }
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            sendJson(500, ['error' => 'Failed to update release record']);
        }

        sendJson(200, [
            'message' => 'Release record updated',
            'id' => $id,
            'release_date' => $releaseDate,
        ]);
        break;

    case 'DELETE':
        requireRole($user, ['cashier']);
        $id = (int) ($_GET['id'] ?? (getJsonInput()['id'] ?? 0));
        if ($id <= 0) {
            sendJson(400, ['error' => 'Valid release id is required']);
        }

        $stmt = $pdo->prepare('DELETE FROM releases WHERE id = ?');
        $stmt->execute([$id]);
        if ($stmt->rowCount() === 0) {
            sendJson(404, ['error' => 'Release record not found']);
        }

        sendJson(200, ['message' => 'Release record deleted', 'id' => $id]);
        break;

    default:
        sendJson(405, ['error' => 'Method not allowed']);
}