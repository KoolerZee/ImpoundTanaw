-- ImpoundTanaw: Impound Lot Records
-- Activity #3: database.sql

-- 1. Users table for authentication & role checks
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `full_name` VARCHAR(120) NOT NULL,
  `username` VARCHAR(60) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('impound_officer', 'cashier') NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Impounded vehicles table
CREATE TABLE IF NOT EXISTS `impounded_vehicles` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `officer_id` INT UNSIGNED NOT NULL,
  `plate_number` VARCHAR(25) NOT NULL,
  `vehicle_type` ENUM('motorcycle', 'tricycle') NOT NULL,
  `daily_rate` DECIMAL(10,2) NOT NULL DEFAULT 50.00,
  `date_in` DATE NOT NULL,
  `status` ENUM('impounded', 'paid', 'released') NOT NULL DEFAULT 'impounded',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_vehicles_officer` (`officer_id`),
  KEY `idx_vehicles_plate` (`plate_number`),
  CONSTRAINT `fk_vehicles_officer`
    FOREIGN KEY (`officer_id`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Violations table
CREATE TABLE IF NOT EXISTS `violations` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `vehicle_id` INT UNSIGNED NOT NULL,
  `violation_name` VARCHAR(150) NOT NULL,
  `fine_amount` DECIMAL(10,2) NOT NULL,
  `date_recorded` DATE NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_violations_vehicle` (`vehicle_id`),
  CONSTRAINT `fk_violations_vehicle`
    FOREIGN KEY (`vehicle_id`) REFERENCES `impounded_vehicles` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Releases table (payment + release record)
CREATE TABLE IF NOT EXISTS `releases` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `vehicle_id` INT UNSIGNED NOT NULL UNIQUE,
  `cashier_id` INT UNSIGNED NOT NULL,
  `storage_fee` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `fines_total` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `total_paid` DECIMAL(10,2) NOT NULL,
  `payment_status` ENUM('unpaid', 'paid') NOT NULL DEFAULT 'unpaid',
  `release_date` DATE DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_releases_cashier` (`cashier_id`),
  CONSTRAINT `fk_releases_vehicle`
    FOREIGN KEY (`vehicle_id`) REFERENCES `impounded_vehicles` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_releases_cashier`
    FOREIGN KEY (`cashier_id`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- Sample Data (for testing roles & release rules)
-- Note: Replace password_hash values with real password_hash() outputs in PHP
-- ============================================================================

INSERT INTO `users` (`id`, `full_name`, `username`, `password_hash`, `role`) VALUES
  (1, 'Officer Marco Reyes', 'officer_marco', '$2y$10$emrpdhKyZVCk7SpzhYLrc.uP543dnGyjwn.O9nZj43SDqOBOk0zQe', 'impound_officer'),
  (2, 'Cashier Elena Santos', 'cashier_elena', '$2y$10$0nrkSNCywZpCfQ9HkxekcOeuehEaFIe1vaklVUJnJ74lnLW/TqMb2', 'cashier')
ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`);

-- Vehicle 1: PASS case — held 5 days, fines paid (150.00) + storage (250.00) = 400.00 paid, eligible/released
-- Vehicle 2: FAIL case — held 4 days, violation fine (500.00) is UNPAID (status = 'impounded'), must be blocked from release
-- Vehicle 3: UNPAID / IMPOUNDED case — another active vehicle waiting for payment
INSERT INTO `impounded_vehicles` (`id`, `officer_id`, `plate_number`, `vehicle_type`, `daily_rate`, `date_in`, `status`) VALUES
  (1, 1, 'MC-401-ABC', 'motorcycle', 50.00, '2026-11-10', 'released'),
  (2, 1, 'TRI-882-KLM', 'tricycle',   75.00, '2026-11-22', 'impounded'),
  (3, 1, 'MC-919-XYZ', 'motorcycle', 50.00, '2026-11-24', 'impounded')
ON DUPLICATE KEY UPDATE `status` = VALUES(`status`);

INSERT INTO `violations` (`id`, `vehicle_id`, `violation_name`, `fine_amount`, `date_recorded`) VALUES
  (1, 1, 'No Helmet', 150.00, '2026-11-10'),
  (2, 2, 'Colorum / Out-of-Line Operation', 500.00, '2026-11-22'),
  (3, 3, 'Disregarding Traffic Sign', 200.00, '2026-11-24')
ON DUPLICATE KEY UPDATE `fine_amount` = VALUES(`fine_amount`);

-- Vehicle 1 has payment recorded ('paid'), so release is valid.
-- Vehicle 2 has an 'unpaid' release/payment entry and status 'impounded', so releasing it should fail/be blocked until paid.
INSERT INTO `releases` (`id`, `vehicle_id`, `cashier_id`, `storage_fee`, `fines_total`, `total_paid`, `payment_status`, `release_date`) VALUES
  (1, 1, 2, 250.00, 150.00, 400.00, 'paid', '2026-11-15'),
  (2, 2, 2, 300.00, 500.00, 0.00,   'unpaid', NULL)
ON DUPLICATE KEY UPDATE `payment_status` = VALUES(`payment_status`), `total_paid` = VALUES(`total_paid`);