-- Migrimi 009: ftesat për instruktorët
-- Admini krijon një ftesë për një email; linku vlen 7 ditë dhe përdoret vetëm një herë.
-- Në databazë ruhet vetëm hash-i SHA-256 i token-it, jo vetë linku.
-- Rollback në fund të skedarit.

BEGIN;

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

COMMIT;

-- ROLLBACK (vetëm nëse duhet kthyer mbrapa):
-- DROP TABLE IF EXISTS invites;
