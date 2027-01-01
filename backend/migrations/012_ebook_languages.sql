-- One ebook, two PDFs: file_name holds the English edition, file_name_kn the
-- Kannada edition. A purchase includes both.

SET @missing = (SELECT COUNT(*) = 0 FROM information_schema.COLUMNS
 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ebooks' AND COLUMN_NAME = 'file_name_kn');
SET @ddl = IF(@missing,
 'ALTER TABLE ebooks ADD COLUMN file_name_kn VARCHAR(120) NULL AFTER original_name, ADD COLUMN original_name_kn VARCHAR(255) NULL AFTER file_name_kn',
 'SELECT 1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
