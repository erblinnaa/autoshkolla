-- Migrimi 003: përfundimi i orëve me raport + mbrojtja nga mbivendosja e orëve
-- Ekzekutohet një herë në Neon. Rollback në fund të skedarit.

BEGIN;

-- 1) Kontroll paraprak: nëse ka orë që mbivendosen, migrimi ndalet këtu
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM lesson_slots a JOIN lesson_slots b
      ON a.instructor_id = b.instructor_id AND a.id < b.id
     AND tstzrange(a.starts_at, a.starts_at + make_interval(mins => a.duration_min))
      && tstzrange(b.starts_at, b.starts_at + make_interval(mins => b.duration_min))
  ) THEN
    RAISE EXCEPTION 'Ka orë që mbivendosen. Rregulloji para migrimit.';
  END IF;
END $$;

-- 2) Ora e mbarimit + ndalimi i mbivendosjes për të njëjtin instruktor
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE lesson_slots ADD COLUMN ends_at TIMESTAMPTZ;
UPDATE lesson_slots SET ends_at = starts_at + make_interval(mins => duration_min);
ALTER TABLE lesson_slots ALTER COLUMN ends_at SET NOT NULL;
ALTER TABLE lesson_slots ADD CONSTRAINT slots_end_after_start CHECK (ends_at > starts_at);
ALTER TABLE lesson_slots ADD CONSTRAINT slots_no_overlap
  EXCLUDE USING gist (instructor_id WITH =, tstzrange(starts_at, ends_at) WITH &&);

-- 3) Raporti i orës praktike (një raport për rezervim)
CREATE TABLE lesson_reports (
  id             SERIAL PRIMARY KEY,
  booking_id     INT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  instructor_id  INT NOT NULL REFERENCES users(id),
  candidate_id   INT NOT NULL REFERENCES users(id),
  duration_min   INT NOT NULL CHECK (duration_min BETWEEN 10 AND 180),
  skills         TEXT[] NOT NULL DEFAULT '{}',
  rating         SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  notes          TEXT CHECK (char_length(notes) <= 1000),
  to_improve     TEXT CHECK (char_length(to_improve) <= 500),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX lesson_reports_candidate_idx ON lesson_reports (candidate_id);

COMMIT;

-- ROLLBACK (vetëm nëse duhet kthyer mbrapa):
-- BEGIN;
-- DROP TABLE lesson_reports;
-- ALTER TABLE lesson_slots DROP CONSTRAINT slots_no_overlap;
-- ALTER TABLE lesson_slots DROP CONSTRAINT slots_end_after_start;
-- ALTER TABLE lesson_slots DROP COLUMN ends_at;
-- COMMIT;
