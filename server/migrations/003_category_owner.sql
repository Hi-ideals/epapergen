-- Story categories belong to one newspaper. The existing rows become the platform's default set,
-- which is copied to each newspaper the first time it opens its categories.
ALTER TABLE categories
  ADD COLUMN user_id INT UNSIGNED NULL AFTER id,
  DROP INDEX slug,
  ADD UNIQUE KEY uq_category_user_slug (user_id, slug),
  ADD INDEX idx_category_user (user_id);
