-- E-Paper Designer: initial schema (MySQL 5.6+ / 8.0, MariaDB 10.x). utf8mb4 for Kannada, Hindi, English.
-- Structured JSON (layouts, settings, configs) is stored in LONGTEXT columns as JSON text so the
-- schema also works on MySQL versions without a native JSON type.

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','designer') NOT NULL DEFAULT 'designer',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  color VARCHAR(16) NOT NULL DEFAULT '#b91c1c',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS media_library (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  web_name VARCHAR(255) NOT NULL,
  thumb_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  width INT UNSIGNED NOT NULL,
  height INT UNSIGNED NOT NULL,
  size_bytes INT UNSIGNED NOT NULL,
  kind ENUM('photo','ad','background','other') NOT NULL DEFAULT 'photo',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_media_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_media_user (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS editor_projects (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  name VARCHAR(190) NOT NULL,
  settings LONGTEXT NOT NULL,
  template_id INT UNSIGNED NULL,
  last_generated_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_project_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_project_user (user_id, updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS articles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  project_id INT UNSIGNED NULL,
  category_id INT UNSIGNED NULL,
  headline VARCHAR(500) NOT NULL,
  subheadline VARCHAR(700) NULL,
  short_description TEXT NULL,
  content_html MEDIUMTEXT NULL,
  featured_image_id INT UNSIGNED NULL,
  additional_images LONGTEXT NULL,
  image_caption VARCHAR(700) NULL,
  image_credit VARCHAR(255) NULL,
  author_name VARCHAR(190) NULL,
  priority TINYINT UNSIGNED NOT NULL DEFAULT 3,
  language ENUM('auto','en','kn','hi') NOT NULL DEFAULT 'auto',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_article_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_article_project FOREIGN KEY (project_id) REFERENCES editor_projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_article_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
  CONSTRAINT fk_article_image FOREIGN KEY (featured_image_id) REFERENCES media_library(id) ON DELETE SET NULL,
  INDEX idx_article_project (project_id, priority)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS newspaper_templates (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  slug VARCHAR(120) NOT NULL,
  name VARCHAR(190) NOT NULL,
  description VARCHAR(500) NULL,
  category VARCHAR(60) NOT NULL DEFAULT 'custom',
  is_system TINYINT(1) NOT NULL DEFAULT 0,
  config LONGTEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_template_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uq_template_slug (user_id, slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS newspaper_pages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id INT UNSIGNED NOT NULL,
  page_order INT UNSIGNED NOT NULL,
  name VARCHAR(190) NOT NULL,
  is_front TINYINT(1) NOT NULL DEFAULT 0,
  template_slug VARCHAR(120) NULL,
  background LONGTEXT NULL,
  layout_json LONGTEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_page_project FOREIGN KEY (project_id) REFERENCES editor_projects(id) ON DELETE CASCADE,
  INDEX idx_page_order (project_id, page_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS page_elements (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  page_id INT UNSIGNED NOT NULL,
  element_uid VARCHAR(64) NOT NULL,
  type VARCHAR(20) NOT NULL,
  role VARCHAR(30) NULL,
  z_index INT NOT NULL DEFAULT 0,
  x DOUBLE NOT NULL DEFAULT 0,
  y DOUBLE NOT NULL DEFAULT 0,
  width DOUBLE NOT NULL DEFAULT 0,
  height DOUBLE NOT NULL DEFAULT 0,
  rotation DOUBLE NOT NULL DEFAULT 0,
  locked TINYINT(1) NOT NULL DEFAULT 0,
  article_id INT UNSIGNED NULL,
  advertisement_id INT UNSIGNED NULL,
  media_id INT UNSIGNED NULL,
  data LONGTEXT NOT NULL,
  CONSTRAINT fk_element_page FOREIGN KEY (page_id) REFERENCES newspaper_pages(id) ON DELETE CASCADE,
  UNIQUE KEY uq_element (page_id, element_uid),
  INDEX idx_element_article (article_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS advertisements (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  project_id INT UNSIGNED NULL,
  name VARCHAR(190) NOT NULL,
  client_name VARCHAR(190) NULL,
  size_type ENUM('full','half','quarter','banner-h','banner-v','classified','custom') NOT NULL DEFAULT 'quarter',
  width_mm DECIMAL(8,2) NULL,
  height_mm DECIMAL(8,2) NULL,
  media_id INT UNSIGNED NULL,
  design LONGTEXT NULL,
  target_page INT UNSIGNED NULL,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_ad_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ad_project FOREIGN KEY (project_id) REFERENCES editor_projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_ad_media FOREIGN KEY (media_id) REFERENCES media_library(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pdf_exports (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  format ENUM('pdf','png') NOT NULL DEFAULT 'pdf',
  page_ids LONGTEXT NULL,
  options LONGTEXT NULL,
  file_name VARCHAR(255) NULL,
  file_size INT UNSIGNED NULL,
  status ENUM('pending','processing','done','failed') NOT NULL DEFAULT 'pending',
  error TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  CONSTRAINT fk_export_project FOREIGN KEY (project_id) REFERENCES editor_projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_export_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS activity_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(60) NULL,
  entity_id INT UNSIGNED NULL,
  details LONGTEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_log_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_log_entity (entity_type, entity_id),
  INDEX idx_log_user (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
