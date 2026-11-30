-- Migrimi 004: hyrje me email dhe fjalëkalim (auth_id = 'email:<email>')
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
-- ROLLBACK: ALTER TABLE users DROP COLUMN password_hash;
