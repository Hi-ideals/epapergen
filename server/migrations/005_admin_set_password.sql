-- The last password the super admin set for a newspaper admin, kept encrypted (AES-256-GCM, key from
-- JWT_SECRET) so the super admin can look it up again. Cleared as soon as the admin chooses their own.
ALTER TABLE users
  ADD COLUMN admin_set_password TEXT NULL AFTER password_hash,
  ADD COLUMN admin_set_password_at DATETIME NULL AFTER admin_set_password;
