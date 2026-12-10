-- Migrimi 011: kandidati mund të ketë vetëm 1 orë vozitjeje në ditë, i garantuar nga databaza
--
-- Numërohen rezervimet "ne_pritje", "konfirmuar" dhe "perfunduar" në të njëjtën datë
-- (sipas orës së Kosovës, Europe/Belgrade). Rezervimet e anuluara ose të refuzuara nuk numërohen,
-- kështu kandidati mund të rezervojë sërish atë ditë.
-- Si te migrimi 007: rreshti i kandidatit bllokohet me FOR UPDATE, që dy kërkesa paralele
-- të mos kalojnë të dyja. Rollback në fund të skedarit.

BEGIN;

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

COMMIT;

-- ROLLBACK (vetëm nëse duhet kthyer mbrapa):
-- BEGIN;
-- DROP TRIGGER IF EXISTS bookings_one_per_day ON bookings;
-- DROP FUNCTION IF EXISTS enforce_one_lesson_per_day();
-- COMMIT;
