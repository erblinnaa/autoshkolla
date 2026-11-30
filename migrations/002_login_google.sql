-- Migrimi 002: hyrje me disa ofrues (Google, GitHub)
-- Ekzekutohet një herë në Neon, pas schema.sql.
ALTER TABLE users RENAME COLUMN github_id TO auth_id;
ALTER TABLE users ADD COLUMN IF NOT EXISTS image TEXT;
UPDATE users SET auth_id = replace(auth_id, 'demo-', 'demo:') WHERE auth_id LIKE 'demo-%';
