-- Migrimi 007: kufiri prej 3 rezervimesh aktive për kandidat, i garantuar nga databaza (L2)
--
-- Pse trigger me FOR UPDATE: një "INSERT ... WHERE COUNT(*) < 3" përdor snapshot-in e marrë
-- në fillim të deklaratës, kështu që dy kërkesa paralele shohin të dyja "2" dhe futen të dyja.
-- Këtu rreshti i kandidatit bllokohet, rezervimet e tij serializohen dhe numërimi bëhet pas bllokimit.
-- Rollback në fund të skedarit.

BEGIN;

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

COMMIT;

-- ROLLBACK (vetëm nëse duhet kthyer mbrapa):
-- BEGIN;
-- DROP TRIGGER IF EXISTS bookings_max_active ON bookings;
-- DROP FUNCTION IF EXISTS enforce_max_active_bookings();
-- COMMIT;
