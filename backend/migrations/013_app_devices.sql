-- Phones that receive notifications from the farmer and admin Android apps.
CREATE TABLE IF NOT EXISTS app_devices (
 id INT AUTO_INCREMENT PRIMARY KEY,
 token VARCHAR(512) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 app ENUM('farmer','admin') NOT NULL,
 user_id INT NULL,
 admin_email VARCHAR(190) NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 last_seen_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_app_devices_token (token),
 INDEX idx_app_devices_user (user_id),
 INDEX idx_app_devices_admin (admin_email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
