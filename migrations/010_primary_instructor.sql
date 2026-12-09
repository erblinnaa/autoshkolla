-- Migrimi 010: instruktori kryesor i kandidatit + historiku i ndryshimeve
-- Vendim projektimi (jo kërkesë ligjore): kandidati ka një instruktor kryesor, por mund të rezervojë
-- edhe te instruktorët e tjerë. Raporti i orës ruan gjithmonë instruktorin që e mbajti realisht orën.
-- Rollback në fund të skedarit.

BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS primary_instructor_id INT REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS users_primary_instructor_idx ON users (primary_instructor_id) WHERE primary_instructor_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS instructor_assignments (
  id             SERIAL PRIMARY KEY,
  candidate_id   INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  instructor_id  INT REFERENCES users(id) ON DELETE SET NULL,   -- NULL = pa instruktor
  changed_by     INT REFERENCES users(id) ON DELETE SET NULL,   -- NULL = sistemi
  source         TEXT NOT NULL CHECK (source IN ('regjistrim', 'admin', 'sistem')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS instructor_assignments_candidate_idx ON instructor_assignments (candidate_id, created_at DESC);

-- Rregulli: vetëm kandidati ka instruktor kryesor, dhe ai duhet të jetë instruktor.
-- Nëse kandidati bëhet staf, instruktori kryesor hiqet.
CREATE OR REPLACE FUNCTION primary_instructor_guard() RETURNS trigger AS $$
BEGIN
  IF NEW.role <> 'kandidat' THEN
    NEW.primary_instructor_id := NULL;
    RETURN NEW;
  END IF;
  IF NEW.primary_instructor_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM users WHERE id = NEW.primary_instructor_id AND role = 'instruktor') THEN
    RAISE EXCEPTION 'Instruktori kryesor duhet të jetë instruktor.' USING ERRCODE = 'P0005';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_primary_instructor_guard ON users;
CREATE TRIGGER users_primary_instructor_guard
  BEFORE INSERT OR UPDATE OF primary_instructor_id, role ON users
  FOR EACH ROW EXECUTE FUNCTION primary_instructor_guard();

-- Kur një instruktor nuk është më instruktor, kandidatët e tij mbeten pa instruktor kryesor (me historik).
CREATE OR REPLACE FUNCTION primary_instructor_release() RETURNS trigger AS $$
BEGIN
  IF OLD.role = 'instruktor' AND NEW.role <> 'instruktor' THEN
    INSERT INTO instructor_assignments (candidate_id, instructor_id, changed_by, source)
      SELECT id, NULL, NULL, 'sistem' FROM users WHERE primary_instructor_id = NEW.id;
    UPDATE users SET primary_instructor_id = NULL WHERE primary_instructor_id = NEW.id;
  END IF;
  RETURN NULL;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_primary_instructor_release ON users;
CREATE TRIGGER users_primary_instructor_release
  AFTER UPDATE OF role ON users
  FOR EACH ROW EXECUTE FUNCTION primary_instructor_release();

COMMIT;

-- ROLLBACK (vetëm nëse duhet kthyer mbrapa):
-- BEGIN;
-- DROP TRIGGER IF EXISTS users_primary_instructor_release ON users;
-- DROP TRIGGER IF EXISTS users_primary_instructor_guard ON users;
-- DROP FUNCTION IF EXISTS primary_instructor_release();
-- DROP FUNCTION IF EXISTS primary_instructor_guard();
-- DROP TABLE IF EXISTS instructor_assignments;
-- ALTER TABLE users DROP COLUMN IF EXISTS primary_instructor_id;
-- COMMIT;
