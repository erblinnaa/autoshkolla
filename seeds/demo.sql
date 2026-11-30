-- Të dhëna DEMO – ekzekutohen VETËM në degën "demo" të Neon, kurrë në databazën reale.
INSERT INTO users (auth_id, name, role) VALUES
  ('demo:instruktor-1', 'Arben Gashi', 'instruktor'),
  ('demo:instruktor-2', 'Drita Krasniqi', 'instruktor'),
  ('demo:kandidat-1', 'Blerta Hoxha', 'kandidat'),
  ('demo:admin-1', 'Pronari i autoshkollës', 'admin');

INSERT INTO lesson_slots (instructor_id, starts_at, ends_at, duration_min, category, meeting_point, lat, lng)
SELECT u.id, d.t, d.t + make_interval(mins => v.m), v.m, v.c, v.p, v.lat, v.lng
FROM (VALUES
  ('demo:instruktor-1', 1, 9, 45, 'B', 'Fushë Kosovë – para Komunës', 42.6370, 21.0930),
  ('demo:instruktor-1', 1, 10, 45, 'B', 'Fushë Kosovë – para Komunës', 42.6370, 21.0930),
  ('demo:instruktor-1', 2, 14, 60, 'B', 'Fushë Kosovë – stacioni i trenit', 42.6400, 21.0950),
  ('demo:instruktor-2', 1, 11, 45, 'B', 'Prishtinë – Sheshi Skënderbeu', 42.6600, 21.1620),
  ('demo:instruktor-2', 2, 16, 45, 'B', 'Prishtinë – AAB', 42.6480, 21.1380),
  ('demo:instruktor-2', 3, 9, 90, 'C', 'Prishtinë – AAB', 42.6480, 21.1380)
) AS v(a, day, hr, m, c, p, lat, lng)
JOIN users u ON u.auth_id = v.a
CROSS JOIN LATERAL (
  SELECT (date_trunc('day', now() AT TIME ZONE 'Europe/Belgrade') AT TIME ZONE 'Europe/Belgrade')
         + make_interval(days => v.day, hours => v.hr) AS t
) d;
