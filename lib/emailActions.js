// @ts-check
'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { hashPassword } from '@/lib/password';
import { normalizeEmail, checkNewPassword } from '@/lib/validation';
import { hashInviteToken } from '@/lib/invites';
import { isTokenUsable, resetPasswordMessage } from '@/lib/emailTokens';
import { issueToken, sendVerificationEmail } from '@/lib/emailSend';
import { mailEnabled, appUrl, sendMail } from '@/lib/mailer';
import { hit } from '@/lib/ratelimit';
import { clientIpFrom, limitError } from '@/lib/ratelimitCore';

// Përgjigje e njëjtë, ekzistojë llogaria apo jo: askush nuk mëson cilat email-e janë të regjistruar.
const SENT = 'Nëse ky email ka llogari, brenda pak minutash do të marrësh një email me linkun. Shiko edhe Spam.';

/**
 * @param {string} email
 */
async function limited(email) {
  const ip = clientIpFrom(await headers());
  const byIp = await hit('email-send', ip);
  const byEmail = await hit('email-send', `email:${email || 'bosh'}`);
  return !byIp.ok || !byEmail.ok ? limitError(byIp, byEmail) : null;
}

/**
 * @param {unknown} _prev
 * @param {FormData} formData
 */
export async function resendVerification(_prev, formData) {
  if (!mailEnabled()) return { error: 'Dërgimi i email-eve nuk është aktiv. Kontakto autoshkollën.' };
  const email = normalizeEmail(formData.get('email'));
  const stop = await limited(email);
  if (stop) return stop;
  const [user] = await sql`
    SELECT id, name, email FROM users
    WHERE auth_id = ${'email:' + email} AND email_verified_at IS NULL`;
  if (user) {
    try { await sendVerificationEmail(user); } catch (err) { console.error('[email] konfirmimi nuk u dërgua:', err.message); }
  }
  return { ok: SENT };
}

/**
 * @param {unknown} _prev
 * @param {FormData} formData
 */
export async function requestPasswordReset(_prev, formData) {
  if (!mailEnabled()) return { error: 'Rikthimi i fjalëkalimit nuk është aktiv. Kontakto autoshkollën.' };
  const email = normalizeEmail(formData.get('email'));
  const stop = await limited(email);
  if (stop) return stop;
  const [user] = await sql`
    SELECT id, name, email FROM users
    WHERE auth_id = ${'email:' + email} AND password_hash IS NOT NULL`;
  if (user) {
    try {
      const token = await issueToken(user.id, 'rivendos');
      await sendMail({ to: user.email, ...resetPasswordMessage(user.name, `${appUrl()}/rivendos/${token}`) });
    } catch (err) {
      console.error('[email] rikthimi nuk u dërgua:', err.message);
    }
  }
  return { ok: SENT };
}

/**
 * @param {unknown} _prev
 * @param {FormData} formData
 */
export async function resetPassword(_prev, formData) {
  const token = String(formData.get('token') || '');
  const password = String(formData.get('password') || '');
  const errors = checkNewPassword(password);
  if (errors.length) return { error: errors.join(' ') };
  if (password !== String(formData.get('password2') || '')) return { error: 'Fjalëkalimet nuk përputhen.' };

  const [row] = await sql`SELECT id, user_id, purpose, expires_at, used_at FROM email_tokens WHERE token_hash = ${hashInviteToken(token)}`;
  if (!isTokenUsable(row, 'rivendos')) return { error: 'Linku nuk vlen më. Kërko një link të ri.' };

  // Një deklaratë: fjalëkalimi ndryshon, email-i konfirmohet (linku erdhi në email) dhe të gjitha linket e rikthimit anulohen
  const updated = await sql`
    WITH used AS (
      UPDATE email_tokens SET used_at = now()
      WHERE user_id = ${row.user_id} AND purpose = 'rivendos' AND used_at IS NULL
      RETURNING id
    )
    UPDATE users SET password_hash = ${await hashPassword(password)}, email_verified_at = COALESCE(email_verified_at, now())
    WHERE id = ${row.user_id} AND EXISTS (SELECT 1 FROM used WHERE id = ${row.id})
    RETURNING id`;
  if (!updated.length) return { error: 'Linku nuk vlen më. Kërko një link të ri.' };
  redirect('/hyr?rivendosur=1');
}
