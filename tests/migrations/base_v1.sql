-- Baza e parë e databazës (v1), PARA migrimit 002 – vetëm për testin e zinxhirit të migrimeve.
-- Historia e git-it fillon pas migrimit 002, prandaj kjo skemë është rindërtuar nga schema.sql
-- dhe nga ajo që migrimet 002–005 ndryshojnë: users.github_id (002 e riemërton në auth_id),
-- pa image/password_hash/required_lessons (002, 004, 005), bookings pa statusin "perfunduar" (006).
-- Përdoret nga tests/migrations.integration.test.js në një databazë të përkohshme. Mos e ekzekuto në Neon.

CREATE TABLE users (
  id          SERIAL PRIMARY KEY,
  github_id   TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  email       TEXT,
  role        TEXT NOT NULL DEFAULT 'kandidat'
              CHECK (role IN ('kandidat', 'instruktor', 'admin')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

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
  UNIQUE (instructor_id, starts_at)
);

CREATE TABLE bookings (
  id            SERIAL PRIMARY KEY,
  slot_id       INT NOT NULL REFERENCES lesson_slots(id) ON DELETE CASCADE,
  candidate_id  INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status        TEXT NOT NULL DEFAULT 'ne_pritje'
                CHECK (status IN ('ne_pritje', 'konfirmuar', 'refuzuar', 'anuluar')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX one_active_booking_per_slot
  ON bookings (slot_id)
  WHERE status IN ('ne_pritje', 'konfirmuar');

CREATE INDEX bookings_candidate_idx ON bookings (candidate_id);

CREATE TABLE favorite_instructors (
  candidate_id   INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  instructor_id  INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (candidate_id, instructor_id)
);

-- Të dhëna si në produksion para migrimeve: llogari demo me formatin e vjetër "demo-",
-- një kandidat me rezervim në të ardhmen, që migrimet të provohen edhe mbi të dhëna.
INSERT INTO users (github_id, name, role) VALUES
  ('demo-instruktor-1', 'Arben Gashi', 'instruktor'),
  ('demo-kandidat-1', 'Blerta Hoxha', 'kandidat');
INSERT INTO lesson_slots (instructor_id, starts_at, duration_min, meeting_point)
  VALUES (1, now() + interval '3 days', 45, 'Fushë Kosovë');
INSERT INTO bookings (slot_id, candidate_id, status) VALUES (1, 2, 'konfirmuar');
