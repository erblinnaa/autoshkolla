-- Autoshkolla – skema për Neon (PostgreSQL)
--
-- ⚠️ VETËM PËR DATABAZË BOSH (instalim i ri).
-- Ky skedar fillon me DROP TABLE dhe FSHIN të gjitha të dhënat ekzistuese.
-- MOS e ekzekuto mbi databazë që përdoret. Për përditësime përdor migrations/ me radhë.
--
-- Ekzekutoje në Neon SQL Editor.

DROP TABLE IF EXISTS email_tokens;
DROP TABLE IF EXISTS instructor_assignments;
DROP TABLE IF EXISTS invites;
DROP TABLE IF EXISTS rate_limits;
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


-- ---------- Migrimi 006 (i përfshirë për instalime të reja) ----------
-- 1) Statusi i ri "perfunduar"
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE bookings ADD CONSTRAINT bookings_status_check
  CHECK (status IN ('ne_pritje', 'konfirmuar', 'refuzuar', 'anuluar', 'perfunduar'));

-- Rezervimet që kanë raport bëhen "perfunduar" (para se të aktivizohen trigger-at)
UPDATE bookings b SET status = 'perfunduar', updated_at = now()
FROM lesson_reports r
WHERE r.booking_id = b.id AND b.status <> 'perfunduar';

-- 2) Mbrojtja e kalimeve të statusit
CREATE OR REPLACE FUNCTION booking_status_guard() RETURNS trigger AS $$
DECLARE slot_start timestamptz;
BEGIN
  IF NEW.status = OLD.status THEN RETURN NEW; END IF;

  IF OLD.status IN ('refuzuar', 'anuluar', 'perfunduar') THEN
    RAISE EXCEPTION 'Statusi "%" është përfundimtar.', OLD.status USING ERRCODE = 'P0003';
  END IF;

  IF NEW.status = 'perfunduar' THEN
    IF OLD.status <> 'konfirmuar' OR NOT EXISTS (SELECT 1 FROM lesson_reports WHERE booking_id = NEW.id) THEN
      RAISE EXCEPTION 'Vetëm një orë e konfirmuar me raport bëhet e përfunduar.' USING ERRCODE = 'P0003';
    END IF;
    RETURN NEW;
  END IF;

  SELECT starts_at INTO slot_start FROM lesson_slots WHERE id = NEW.slot_id;
  IF slot_start <= now() THEN
    RAISE EXCEPTION 'Ora ka filluar; statusi nuk mund të ndryshohet.' USING ERRCODE = 'P0003';
  END IF;

  IF NEW.status IN ('konfirmuar', 'refuzuar') AND OLD.status <> 'ne_pritje' THEN
    RAISE EXCEPTION 'Vetëm kërkesat në pritje konfirmohen ose refuzohen.' USING ERRCODE = 'P0003';
  END IF;
  -- anuluar: lejohet nga ne_pritje dhe konfirmuar, para fillimit
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS bookings_status_guard ON bookings;
CREATE TRIGGER bookings_status_guard
  BEFORE UPDATE OF status ON bookings
  FOR EACH ROW EXECUTE FUNCTION booking_status_guard();

-- 3) Raporti: vetëm për orë të konfirmuar që ka filluar
CREATE OR REPLACE FUNCTION lesson_report_guard() RETURNS trigger AS $$
DECLARE b_status text; slot_start timestamptz;
BEGIN
  SELECT b.status, s.starts_at INTO b_status, slot_start
  FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id
  WHERE b.id = NEW.booking_id
  FOR UPDATE OF b;  -- bllokon rezervimin: anulimi paralel pret këtë transaksion

  IF b_status IS DISTINCT FROM 'konfirmuar' THEN
    RAISE EXCEPTION 'Raporti kërkon një orë të konfirmuar.' USING ERRCODE = 'P0002';
  END IF;
  IF slot_start > now() THEN
    RAISE EXCEPTION 'Ora nuk ka filluar ende.' USING ERRCODE = 'P0002';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS lesson_reports_guard ON lesson_reports;
CREATE TRIGGER lesson_reports_guard
  BEFORE INSERT ON lesson_reports
  FOR EACH ROW EXECUTE FUNCTION lesson_report_guard();

-- 4) Raporti dhe statusi "perfunduar" në të njëjtin transaksion
CREATE OR REPLACE FUNCTION lesson_report_complete() RETURNS trigger AS $$
BEGIN
  UPDATE bookings SET status = 'perfunduar', updated_at = now() WHERE id = NEW.booking_id;
  RETURN NULL;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS lesson_reports_complete ON lesson_reports;
CREATE TRIGGER lesson_reports_complete
  AFTER INSERT ON lesson_reports
  FOR EACH ROW EXECUTE FUNCTION lesson_report_complete();


-- ---------- Migrimi 007 (i përfshirë për instalime të reja) ----------
CREATE OR REPLACE FUNCTION enforce_max_active_bookings() RETURNS trigger AS $$
DECLARE active_count int;
BEGIN
  IF NEW.status NOT IN ('ne_pritje', 'konfirmuar') THEN RETURN NEW; END IF;

  PERFORM 1 FROM users WHERE id = NEW.candidate_id FOR UPDATE;

  SELECT count(*) INTO active_count
  FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id
  WHERE b.candidate_id = NEW.candidate_id
    AND b.status IN ('ne_pritje', 'konfirmuar')
    AND s.starts_at > now();

  IF active_count >= 3 THEN
    RAISE EXCEPTION 'Mund të kesh maksimum 3 rezervime aktive.' USING ERRCODE = 'P0004';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS bookings_max_active ON bookings;
CREATE TRIGGER bookings_max_active
  BEFORE INSERT ON bookings
  FOR EACH ROW EXECUTE FUNCTION enforce_max_active_bookings();


-- ---------- Migrimi 008 (i përfshirë për instalime të reja) ----------
CREATE TABLE IF NOT EXISTS rate_limits (
  key           TEXT NOT NULL,
  window_start  TIMESTAMPTZ NOT NULL,
  hits          INT NOT NULL DEFAULT 1,
  PRIMARY KEY (key, window_start)
);
CREATE INDEX IF NOT EXISTS rate_limits_window_idx ON rate_limits (window_start);


-- PAS HYRJES SË PARË: bëje veten instruktor për testim
-- UPDATE users SET role = 'instruktor' WHERE email = 'EMAILI-YT';

-- Ftesat për instruktorët (migrimi 009)

CREATE TABLE IF NOT EXISTS invites (
  id          SERIAL PRIMARY KEY,
  token_hash  TEXT UNIQUE NOT NULL,
  email       TEXT NOT NULL,
  role        TEXT NOT NULL DEFAULT 'instruktor' CHECK (role = 'instruktor'),
  created_by  INT REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  used_by     INT REFERENCES users(id) ON DELETE SET NULL,
  revoked_at  TIMESTAMPTZ,
  CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS invites_open_idx ON invites (email) WHERE used_at IS NULL AND revoked_at IS NULL;


-- Instruktori kryesor i kandidatit + historiku (migrimi 010)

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


-- ---------- Migrimi 011 (i përfshirë për instalime të reja) ----------

CREATE OR REPLACE FUNCTION enforce_one_lesson_per_day() RETURNS trigger AS $$
DECLARE new_day date;
BEGIN
  IF NEW.status NOT IN ('ne_pritje', 'konfirmuar') THEN RETURN NEW; END IF;

  PERFORM 1 FROM users WHERE id = NEW.candidate_id FOR UPDATE;

  SELECT (starts_at AT TIME ZONE 'Europe/Belgrade')::date INTO new_day
  FROM lesson_slots WHERE id = NEW.slot_id;

  IF EXISTS (
    SELECT 1 FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id
    WHERE b.candidate_id = NEW.candidate_id
      AND b.status IN ('ne_pritje', 'konfirmuar', 'perfunduar')
      AND (s.starts_at AT TIME ZONE 'Europe/Belgrade')::date = new_day
  ) THEN
    RAISE EXCEPTION 'Mund të rezervosh vetëm një orë në ditë.' USING ERRCODE = 'P0006';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS bookings_one_per_day ON bookings;
CREATE TRIGGER bookings_one_per_day
  BEFORE INSERT ON bookings
  FOR EACH ROW EXECUTE FUNCTION enforce_one_lesson_per_day();

-- ---------- Migrimi 012 (i përfshirë për instalime të reja) ----------
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS email_tokens (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose    TEXT NOT NULL CHECK (purpose IN ('verifiko', 'rivendos')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS email_tokens_user_purpose ON email_tokens (user_id, purpose);
