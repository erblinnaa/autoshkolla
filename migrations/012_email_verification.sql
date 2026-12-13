-- Migrimi 012: verifikimi i email-it dhe rikthimi i fjalëkalimit
--
-- users.email_verified_at: kur u konfirmua email-i (NULL = ende jo).
-- Llogaritë ekzistuese me fjalëkalim shënohen si të verifikuara, që askush të mos bllokohet nga ky ndryshim.
-- email_tokens: linket e njëpërdorimshme që dërgohen me email. Në databazë ruhet vetëm SHA-256 i token-it,
-- si te ftesat (migrimi 009). Rollback në fund të skedarit.

BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;
UPDATE users SET email_verified_at = now() WHERE password_hash IS NOT NULL AND email_verified_at IS NULL;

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

COMMIT;

-- ROLLBACK (vetëm nëse duhet kthyer mbrapa):
-- BEGIN;
-- DROP TABLE IF EXISTS email_tokens;
-- ALTER TABLE users DROP COLUMN IF EXISTS email_verified_at;
-- COMMIT;
