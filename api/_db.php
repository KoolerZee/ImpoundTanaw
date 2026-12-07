<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';

function getDbConnection(): PDO {
    return db();
}
