-- Autoshkolla – skema për Neon (PostgreSQL)
-- Ekzekutoje në Neon SQL Editor.

DROP TABLE IF EXISTS lesson_reports;
DROP TABLE IF EXISTS favorite_instructors;
DROP TABLE IF EXISTS bookings;
DROP TABLE IF EXISTS lesson_slots;
DROP TABLE IF EXISTS users;

-- Përdoruesit (hyrja me Google ose GitHub; auth_id = 'ofruesi:id')
CREATE TABLE users (
  id          SERIAL PRIMARY KEY,
  auth_id     TEXT UNIQUE NOT NULL,
  image       TEXT,
  password_hash TEXT,
  required_lessons SMALLINT NOT NULL DEFAULT 20 CHECK (required_lessons BETWEEN 1 AND 60),
  name        TEXT NOT NULL,
  email       TEXT,
  role        TEXT NOT NULL DEFAULT 'kandidat'
              CHECK (role IN ('kandidat', 'instruktor', 'admin')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Orët e vozitjes që i krijon instruktori
CREATE TABLE lesson_slots (
  id             SERIAL PRIMARY KEY,
  instructor_id  INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  starts_at      TIMESTAMPTZ NOT NULL,
  duration_min   INT NOT NULL DEFAULT 45 CHECK (duration_min BETWEEN 30 AND 120),
  category       TEXT NOT NULL DEFAULT 'B' CHECK (category IN ('A', 'B', 'C', 'D')),
  meeting_point  TEXT NOT NULL,
  lat            DOUBLE PRECISION,
  lng            DOUBLE PRECISION,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- instruktori nuk mund të ketë dy orë në të njëjtën kohë
  UNIQUE (instructor_id, starts_at)
);

-- Rezervimet e kandidatëve
CREATE TABLE bookings (
  id            SERIAL PRIMARY KEY,
  slot_id       INT NOT NULL REFERENCES lesson_slots(id) ON DELETE CASCADE,
  candidate_id  INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status        TEXT NOT NULL DEFAULT 'ne_pritje'
                CHECK (status IN ('ne_pritje', 'konfirmuar', 'refuzuar', 'anuluar')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- PA REZERVIM TË DYFISHTË:
-- një orë mund të ketë vetëm një rezervim aktiv (në pritje ose të konfirmuar).
-- Edhe nëse dy kërkesa vijnë në të njëjtën milisekondë, databaza e refuzon të dytën.
CREATE UNIQUE INDEX one_active_booking_per_slot
  ON bookings (slot_id)
  WHERE status IN ('ne_pritje', 'konfirmuar');

CREATE INDEX bookings_candidate_idx ON bookings (candidate_id);

-- Instruktorët e preferuar (Java 9 – UI optimiste)
CREATE TABLE favorite_instructors (
  candidate_id   INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  instructor_id  INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (candidate_id, instructor_id)
);

-- ---------- Të dhëna demo ----------
-- Dy instruktorë fiktivë (auth_id fiktiv, nuk mund të hyjnë).
INSERT INTO users (auth_id, name, role) VALUES
  ('demo:instruktor-1', 'Arben Gashi', 'instruktor'),
  ('demo:instruktor-2', 'Drita Krasniqi', 'instruktor');

-- Orë për ditët në vijim (pika e takimit në Fushë Kosovë dhe Prishtinë)
INSERT INTO lesson_slots (instructor_id, starts_at, duration_min, category, meeting_point, lat, lng) VALUES
  (1, (date_trunc('day', now() AT TIME ZONE 'Europe/Belgrade') AT TIME ZONE 'Europe/Belgrade') + interval '1 day 9 hours',  45, 'B', 'Fushë Kosovë – para Komunës', 42.6370, 21.0930),
  (1, (date_trunc('day', now() AT TIME ZONE 'Europe/Belgrade') AT TIME ZONE 'Europe/Belgrade') + interval '1 day 10 hours', 45, 'B', 'Fushë Kosovë – para Komunës', 42.6370, 21.0930),
  (1, (date_trunc('day', now() AT TIME ZONE 'Europe/Belgrade') AT TIME ZONE 'Europe/Belgrade') + interval '2 days 14 hours', 60, 'B', 'Fushë Kosovë – stacioni i trenit', 42.6400, 21.0950),
  (2, (date_trunc('day', now() AT TIME ZONE 'Europe/Belgrade') AT TIME ZONE 'Europe/Belgrade') + interval '1 day 11 hours', 45, 'B', 'Prishtinë – Sheshi Skënderbeu', 42.6600, 21.1620),
  (2, (date_trunc('day', now() AT TIME ZONE 'Europe/Belgrade') AT TIME ZONE 'Europe/Belgrade') + interval '2 days 16 hours', 45, 'B', 'Prishtinë – AAB', 42.6480, 21.1380),
  (2, (date_trunc('day', now() AT TIME ZONE 'Europe/Belgrade') AT TIME ZONE 'Europe/Belgrade') + interval '3 days 9 hours',  90, 'C', 'Prishtinë – AAB', 42.6480, 21.1380);

-- ---------- Migrimi 003 (i përfshirë për instalime të reja) ----------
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


-- PAS HYRJES SË PARË: bëje veten instruktor për testim
-- UPDATE users SET role = 'instruktor' WHERE email = 'EMAILI-YT';
