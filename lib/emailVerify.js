// @ts-check
import { sql } from '@/lib/db';
import { hashInviteToken } from '@/lib/invites';
import { isTokenUsable } from '@/lib/emailTokens';

/**
 * Konfirmon email-in me token-in nga linku. Kthen true nëse u konfirmua tani.
 * @param {string} token
 */
export async function verifyEmailToken(token) {
  const [row] = await sql`SELECT id, user_id, purpose, expires_at, used_at FROM email_tokens WHERE token_hash = ${hashInviteToken(token)}`;
  if (!isTokenUsable(row, 'verifiko')) return false;
  const done = await sql`
    WITH used AS (UPDATE email_tokens SET used_at = now() WHERE id = ${row.id} AND used_at IS NULL RETURNING user_id)
    UPDATE users SET email_verified_at = COALESCE(email_verified_at, now())
    WHERE id = (SELECT user_id FROM used)
    RETURNING id`;
  return done.length > 0;
}

/**
 * Vetëm kontrollon (pa e përdorur) nëse linku i rikthimit vlen – për faqen /rivendos.
 * @param {string} token
 */
export async function resetTokenUsable(token) {
  const [row] = await sql`SELECT purpose, expires_at, used_at FROM email_tokens WHERE token_hash = ${hashInviteToken(token)}`;
  return isTokenUsable(row, 'rivendos');
}
