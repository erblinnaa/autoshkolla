-- Migrimi 006: rregullat e statusit të rezervimeve (K2), të zbatuara në databazë
--
--   ne_pritje ──konfirmo (para fillimit)──▶ konfirmuar ──raport (pas fillimit)──▶ perfunduar
--      │                                       │
--      ├─refuzo (para fillimit)──▶ refuzuar     └─anulo (para fillimit)──▶ anuluar
--      └─anulo  (para fillimit)──▶ anuluar
--   refuzuar / anuluar / perfunduar janë përfundimtare.
--
-- Rollback në fund të skedarit.

BEGIN;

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

COMMIT;

-- ROLLBACK (vetëm nëse duhet kthyer mbrapa):
-- BEGIN;
-- DROP TRIGGER IF EXISTS lesson_reports_complete ON lesson_reports;
-- DROP TRIGGER IF EXISTS lesson_reports_guard ON lesson_reports;
-- DROP TRIGGER IF EXISTS bookings_status_guard ON bookings;
-- DROP FUNCTION IF EXISTS lesson_report_complete(), lesson_report_guard(), booking_status_guard();
-- UPDATE bookings SET status = 'konfirmuar' WHERE status = 'perfunduar';
-- ALTER TABLE bookings DROP CONSTRAINT bookings_status_check;
-- ALTER TABLE bookings ADD CONSTRAINT bookings_status_check
--   CHECK (status IN ('ne_pritje', 'konfirmuar', 'refuzuar', 'anuluar'));
-- COMMIT;
