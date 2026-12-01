-- Migrimi 008: kufizimi i kërkesave (K1) – login, regjistrim, rezervime, raporte
-- Një rresht për çdo çelës dhe dritare kohore; numëruesi rritet me UPSERT atomik.
-- Rollback në fund të skedarit.

BEGIN;

CREATE TABLE IF NOT EXISTS rate_limits (
  key           TEXT NOT NULL,
  window_start  TIMESTAMPTZ NOT NULL,
  hits          INT NOT NULL DEFAULT 1,
  PRIMARY KEY (key, window_start)
);
CREATE INDEX IF NOT EXISTS rate_limits_window_idx ON rate_limits (window_start);

COMMIT;

-- ROLLBACK (vetëm nëse duhet kthyer mbrapa):
-- DROP TABLE IF EXISTS rate_limits;
