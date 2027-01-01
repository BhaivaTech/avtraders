-- Ebook catalogue and one-time ebook purchases.
-- user_id / payment_id are indexed without foreign keys so a sale stays on
-- record even if the farmer account or payment row is removed later.

CREATE TABLE IF NOT EXISTS ebooks (
 id INT AUTO_INCREMENT PRIMARY KEY,
 slug VARCHAR(120) NOT NULL UNIQUE,
 crop VARCHAR(120) NOT NULL,
 title VARCHAR(180) NOT NULL,
 subtitle VARCHAR(255) NOT NULL DEFAULT '',
 price DECIMAL(12,2) NOT NULL DEFAULT 0,
 cover_url VARCHAR(255) NOT NULL DEFAULT '',
 file_name VARCHAR(120) NULL,
 original_name VARCHAR(255) NULL,
 status ENUM('coming_soon','published','hidden') NOT NULL DEFAULT 'coming_soon',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ebook_orders (
 id INT AUTO_INCREMENT PRIMARY KEY,
 ebook_id INT NOT NULL,
 user_id INT NOT NULL,
 mobile CHAR(10) NOT NULL,
 amount DECIMAL(12,2) NOT NULL,
 payment_id INT NOT NULL,
 status ENUM('pending','paid','failed') NOT NULL DEFAULT 'pending',
 owner_password CHAR(32) NOT NULL,
 paid_at DATETIME NULL,
 download_count INT NOT NULL DEFAULT 0,
 last_download_at DATETIME NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_ebook_orders_payment (payment_id),
 INDEX idx_ebook_orders_user (user_id, status),
 INDEX idx_ebook_orders_status (status, id),
 FOREIGN KEY (ebook_id) REFERENCES ebooks(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO ebooks (slug, crop, title, subtitle, cover_url) VALUES
 ('ginger', 'Ginger', 'Your Crop’s Own Doctor', 'From Planting to Harvest', '/images/ebooks/ginger-cover.png'),
 ('tomato', 'Tomato', 'Your Crop’s Own Doctor', 'From Nursery to Harvest', '/images/ebooks/tomato-cover.png'),
 ('watermelon', 'Watermelon', 'Your Crop’s Own Doctor', 'From Sowing to Harvest', '/images/ebooks/watermelon-cover.png');
