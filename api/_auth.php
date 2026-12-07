<?php
declare(strict_types=1);

$allowedOrigins = [
    'http://localhost:8081',
    'http://127.0.0.1:8081',
];
$configuredOrigins = getenv('MOBILE_APP_ALLOWED_ORIGINS');
if (is_string($configuredOrigins) && trim($configuredOrigins) !== '') {
    $allowedOrigins = array_merge(
        $allowedOrigins,
        array_filter(array_map('trim', explode(',', $configuredOrigins)))
    );
}

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$originAllowed = $origin !== '' && in_array($origin, $allowedOrigins, true);
if ($originAllowed) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Accept, Content-Type');
    header('Vary: Origin');
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code($originAllowed ? 204 : 403);
    exit;
}

if (session_status() === PHP_SESSION_NONE) {
    session_start([
        'cookie_httponly' => true,
        'cookie_samesite' => 'Lax',
    ]);
}

function sendJson(int $statusCode, array $payload): void {
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload);
    exit;
}

function getJsonInput(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        sendJson(400, ['error' => 'Invalid JSON payload']);
    }
    return $decoded;
}

function requireAuth(): array {
    if (empty($_SESSION['user']) || !is_array($_SESSION['user'])) {
        sendJson(401, ['error' => 'Authentication required']);
    }
    return $_SESSION['user'];
}

function requireRole(array $user, array $allowedRoles): void {
    $role = $user['role'] ?? '';
    if (!in_array($role, $allowedRoles, true)) {
        sendJson(403, [
            'error' => 'Forbidden: insufficient permissions for your role',
            'required_roles' => $allowedRoles,
        ]);
    }
}