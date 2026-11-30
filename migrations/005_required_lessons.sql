-- Migrimi 005: numri i orëve praktike sipas kandidatit (paketa e autoshkollës)
ALTER TABLE users ADD COLUMN IF NOT EXISTS required_lessons SMALLINT NOT NULL DEFAULT 20
  CHECK (required_lessons BETWEEN 1 AND 60);
-- ROLLBACK: ALTER TABLE users DROP COLUMN required_lessons;
