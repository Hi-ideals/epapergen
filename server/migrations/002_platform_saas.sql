-- Platform / SaaS layer: a super admin manages many newspapers (each run by an "admin" account),
-- subscription plans with limits, account status, platform settings (SMTP…) and an email log.

ALTER TABLE users
  MODIFY role ENUM('superadmin','admin','designer') NOT NULL DEFAULT 'admin',
  ADD COLUMN newspaper_name VARCHAR(190) NULL AFTER name,
  ADD COLUMN phone VARCHAR(40) NULL AFTER email,
  ADD COLUMN status ENUM('active','inactive') NOT NULL DEFAULT 'active' AFTER role,
  ADD COLUMN plan_id INT UNSIGNED NULL AFTER status,
  ADD COLUMN plan_started_at DATETIME NULL AFTER plan_id,
  ADD COLUMN plan_expires_at DATETIME NULL AFTER plan_started_at,
  ADD COLUMN limits_override LONGTEXT NULL AFTER plan_expires_at,
  ADD COLUMN notes TEXT NULL AFTER limits_override,
  ADD COLUMN last_login_at DATETIME NULL AFTER notes,
  ADD COLUMN reminders_sent VARCHAR(120) NULL AFTER last_login_at; -- 'expiry-date|7,1,0' reminders already mailed

-- existing accounts become newspaper admins
UPDATE users SET role = 'admin' WHERE role = 'designer';

CREATE TABLE IF NOT EXISTS plans (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(500) NULL,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  currency VARCHAR(8) NOT NULL DEFAULT 'INR',
  billing_period ENUM('monthly','quarterly','yearly','lifetime','custom') NOT NULL DEFAULT 'monthly',
  duration_days INT UNSIGNED NULL,               -- NULL = never expires
  max_projects INT UNSIGNED NULL,                -- NULL = unlimited
  max_pages INT UNSIGNED NULL,                   -- pages per edition
  max_articles INT UNSIGNED NULL,                -- stories in total
  max_articles_month INT UNSIGNED NULL,          -- new stories per calendar month
  max_ads INT UNSIGNED NULL,
  max_media_mb INT UNSIGNED NULL,                -- uploaded pictures (MB)
  max_exports_month INT UNSIGNED NULL,           -- PDF exports per calendar month
  features LONGTEXT NULL,                        -- JSON: { customHeaders, headerImage, pngExport, ... }
  color VARCHAR(16) NOT NULL DEFAULT '#4f46e5',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  is_default TINYINT(1) NOT NULL DEFAULT 0,      -- given to self sign-ups
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subscription_history (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  plan_id INT UNSIGNED NULL,
  action VARCHAR(40) NOT NULL,                   -- assigned / renewed / extended / cancelled
  starts_at DATETIME NULL,
  expires_at DATETIME NULL,
  amount DECIMAL(10,2) NULL,
  note VARCHAR(500) NULL,
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_subhist_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_subhist_user (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS platform_settings (
  name VARCHAR(80) PRIMARY KEY,
  value LONGTEXT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS email_logs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  to_email VARCHAR(190) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  template VARCHAR(60) NULL,
  status ENUM('sent','failed') NOT NULL,
  error VARCHAR(1000) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_email_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_resets (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_reset_token (token_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- starter plans (super admin can edit / add more)
INSERT INTO plans (name, description, price, billing_period, duration_days, max_projects, max_pages, max_articles, max_articles_month, max_ads, max_media_mb, max_exports_month, features, color, is_default, sort_order) VALUES
('Free Trial', '14 days to try everything on a small scale', 0, 'custom', 14, 2, 8, 50, NULL, 10, 200, 10, '{"customHeaders":true,"headerImage":true,"pngExport":true}', '#64748b', 1, 1),
('Basic', 'A small daily or weekly paper', 999, 'monthly', 30, 5, 12, 500, 300, 50, 2000, 60, '{"customHeaders":true,"headerImage":true,"pngExport":true}', '#2563eb', 0, 2),
('Professional', 'Daily newspaper with several editions', 2499, 'monthly', 30, 30, 32, NULL, 2000, 300, 10000, 400, '{"customHeaders":true,"headerImage":true,"pngExport":true}', '#7c3aed', 0, 3),
('Enterprise', 'Unlimited – for newspaper groups', 24999, 'yearly', 365, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '{"customHeaders":true,"headerImage":true,"pngExport":true}', '#b45309', 0, 4);

INSERT INTO platform_settings (name, value) VALUES
('general', '{"platformName":"E-Paper Designer","allowSignup":true,"supportEmail":"","reminderDays":[7,1]}');

-- the platform owner: superadmin@epaper.local / Super@123  (change the password after the first sign-in,
-- or create your own with:  npm run create-superadmin -- you@example.com "YourPassword" "Your Name")
INSERT IGNORE INTO users (name, email, password_hash, role, status) VALUES
('Super Admin', 'superadmin@epaper.local', '$2b$10$vNNMhzJ09AIGDA4E.88RBuBLwC.zhJ3RzP1M64juQJ4B9InjOLaNu', 'superadmin', 'active');
