<?php
declare(strict_types=1);

/**
 * Computes billable days held (minimum 1 day if held today or more),
 * storage fee, total violation fines, and grand total due.
 */
function computeVehicleFeeSummary(PDO $pdo, int $vehicleId): ?array {
    $stmt = $pdo->prepare(
        'SELECT id, plate_number, vehicle_type, daily_rate, date_in, status
         FROM impounded_vehicles
         WHERE id = ?'
    );
    $stmt->execute([$vehicleId]);
    $vehicle = $stmt->fetch();

    if (!$vehicle) {
        return null;
    }

    $fineStmt = $pdo->prepare(
        'SELECT COALESCE(SUM(fine_amount), 0) AS fines_total
         FROM violations
         WHERE vehicle_id = ?'
    );
    $fineStmt->execute([$vehicleId]);
    $finesTotal = (float) ($fineStmt->fetch()['fines_total'] ?? 0);

    $dateIn = new DateTimeImmutable($vehicle['date_in']);
    $today = new DateTimeImmutable('today');
    $diffDays = (int) $dateIn->diff($today)->format('%r%a');
    $daysHeld = max(1, $diffDays + 1);

    $dailyRate = (float) $vehicle['daily_rate'];
    $storageFee = round($daysHeld * $dailyRate, 2);
    $finesTotal = round($finesTotal, 2);
    $totalDue = round($storageFee + $finesTotal, 2);

    return [
        'vehicle' => $vehicle,
        'days_held' => $daysHeld,
        'daily_rate' => $dailyRate,
        'storage_fee' => $storageFee,
        'fines_total' => $finesTotal,
        'total_due' => $totalDue,
    ];
}

/**
 * Rule: A vehicle can be released only after payment is recorded and verified.
 * Returns null if allowed, or an HTTP status + error message if blocked.
 */
function validateReleaseEligibility(PDO $pdo, int $vehicleId, ?array $releaseRow): ?array {
    $summary = computeVehicleFeeSummary($pdo, $vehicleId);
    if ($summary === null) {
        return [404, 'Impounded vehicle not found'];
    }

    if ($summary['vehicle']['status'] === 'released') {
        return [409, 'Rule violation: vehicle has already been released'];
    }

    if (!$releaseRow || ($releaseRow['payment_status'] ?? 'unpaid') !== 'paid') {
        return [
            409,
            'Rule violation: vehicle cannot be released until payment is recorded as paid',
            'required_total_due' => $summary['total_due'],
        ];
    }

    $paidAmount = round((float) ($releaseRow['total_paid'] ?? 0), 2);
    if ($paidAmount < $summary['total_due']) {
        return [
            409,
            'Rule violation: recorded payment is less than total computed storage fee + fines',
            'required_total_due' => $summary['total_due'],
            'total_paid' => $paidAmount,
        ];
    }

    return null;
}