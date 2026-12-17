-- Each newspaper can have its own web addresses: a custom domain (epaper.kashiputra.com, verified
-- through DNS) or a subdomain of the platform (kashiputra.your-platform.com).
CREATE TABLE IF NOT EXISTS newspaper_domains (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  domain VARCHAR(190) NOT NULL,                  -- 190: index limit of older MySQL (767 bytes)
  kind ENUM('custom','subdomain') NOT NULL DEFAULT 'custom',
  is_primary TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('pending','verified','failed') NOT NULL DEFAULT 'pending',
  verify_token CHAR(32) NOT NULL,
  txt_ok TINYINT(1) NOT NULL DEFAULT 0,
  dns_ok TINYINT(1) NOT NULL DEFAULT 0,
  last_error VARCHAR(500) NULL,
  verified_at DATETIME NULL,
  last_checked_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_domain (domain),
  INDEX idx_domain_user (user_id),
  CONSTRAINT fk_domain_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
