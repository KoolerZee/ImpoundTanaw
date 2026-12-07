<?php
declare(strict_types=1);

require_once __DIR__ . '/_db.php';
require_once __DIR__ . '/_auth.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

switch ($method) {
    case 'GET':
        if (empty($_SESSION['user'])) {
            sendJson(200, ['authenticated' => false, 'user' => null]);
        }
        sendJson(200, ['authenticated' => true, 'user' => $_SESSION['user']]);
        break;

    case 'POST':
        $data = getJsonInput();
        $username = trim((string) ($data['username'] ?? ''));
        $password = (string) ($data['password'] ?? '');

        if ($username === '' || $password === '') {
            sendJson(400, ['error' => 'Username and password are required']);
        }

        $pdo = getDbConnection();
        $stmt = $pdo->prepare(
            'SELECT id, full_name, username, password_hash, role
             FROM users
             WHERE username = ?
             LIMIT 1'
        );
        $stmt->execute([$username]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, (string) $user['password_hash'])) {
            sendJson(401, ['error' => 'Invalid username or password']);
        }

        $_SESSION['user'] = [
            'id' => (int) $user['id'],
            'full_name' => $user['full_name'],
            'username' => $user['username'],
            'role' => $user['role'],
        ];

        sendJson(200, [
            'message' => 'Login successful',
            'user' => $_SESSION['user'],
        ]);
        break;

    case 'DELETE':
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(
                session_name(),
                '',
                time() - 42000,
                $params['path'],
                $params['domain'],
                $params['secure'],
                $params['httponly']
            );
        }
        session_destroy();
        sendJson(200, ['message' => 'Logged out']);
        break;

    default:
        sendJson(405, ['error' => 'Method not allowed']);
}