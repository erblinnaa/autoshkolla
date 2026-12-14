// @ts-check
'use server';

import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { AuthError, CredentialsSignin } from 'next-auth';
import { signIn } from '@/auth';
import { sql, UNIQUE_VIOLATION } from '@/lib/db';
import { hashPassword } from '@/lib/password';
import { validateRegistration, normalizeEmail, parseInstructorChoice, INSTRUCTOR_RULE_VIOLATION } from '@/lib/validation';
import { hit } from '@/lib/ratelimit';
import { clientIpFrom, limitError } from '@/lib/ratelimitCore';
import { mailEnabled } from '@/lib/mailer';
import { sendVerificationEmail } from '@/lib/emailSend';

/** @param {unknown} p */
const safePath = (p) => { const s = String(p || '/'); return s.startsWith('/') && !s.startsWith('//') ? s : '/'; };


/**
 * @param {unknown} _prev
 * @param {FormData} formData
 */
export async function loginWithEmail(_prev, formData) {
  const email = normalizeEmail(formData.get('email'));
  const ip = clientIpFrom(await headers());
  const byIp = await hit('login-ip', ip);
  const byEmail = await hit('login-email', email || 'bosh');
  if (!byIp.ok || !byEmail.ok) return limitError(byIp, byEmail);

  try {
    await signIn('email', {
      email,
      password: String(formData.get('password') || ''),
      redirectTo: safePath(formData.get('callbackUrl')),
    });
  } catch (err) {
    // Fjalëkalimi është i saktë, por email-i ende nuk është konfirmuar (auth.js → UnverifiedEmail)
    if (err instanceof CredentialsSignin && err.code === 'unverified') {
      return { error: 'Konfirmo email-in nga linku që të dërguam. Nuk e gjen? Dërgo sërish.', unverified: true, email };
    }
    if (err instanceof AuthError) return { error: 'Email-i ose fjalëkalimi nuk është i saktë.' };
    throw err; // redirect-i i suksesit kalon këtu
  }
}

/**
 * @param {unknown} _prev
 * @param {FormData} formData
 */
export async function register(_prev, formData) {
  const limit = await hit('register', clientIpFrom(await headers()));
  if (!limit.ok) return limitError(limit);

  const result = validateRegistration({
    name: formData.get('name'), email: formData.get('email'), password: formData.get('password'),
  });
  if (!result.ok) return { error: result.errors.join(' ') };
  const { name, email, password } = result.value;
  const choice = parseInstructorChoice(formData.get('instructorId'));
  if (!choice.ok) return { error: choice.error };

  try {
    // Një deklaratë: përdoruesi dhe historiku i instruktorit ruhen bashkë (trigger-i P0005 kontrollon instruktorin)
    await sql`
      WITH u AS (
        INSERT INTO users (auth_id, name, email, password_hash, primary_instructor_id, email_verified_at)
        VALUES (${'email:' + email}, ${name}, ${email}, ${await hashPassword(password)}, ${choice.value},
                ${mailEnabled() ? null : new Date().toISOString()})
        RETURNING id, primary_instructor_id
      )
      INSERT INTO instructor_assignments (candidate_id, instructor_id, changed_by, source)
      SELECT id, primary_instructor_id, id, 'regjistrim' FROM u WHERE primary_instructor_id IS NOT NULL`;
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) return { error: 'Ky email ka tashmë llogari. Hyr me fjalëkalimin tënd.' };
    if (err.code === INSTRUCTOR_RULE_VIOLATION) return { error: 'Instruktori i zgjedhur nuk është i vlefshëm. Zgjidh përsëri.' };
    throw err;
  }
  if (mailEnabled()) {
    // Llogaria aktivizohet pasi kandidati klikon linkun në email
    const [user] = await sql`SELECT id, name, email FROM users WHERE auth_id = ${'email:' + email}`;
    try { await sendVerificationEmail(user); } catch (err) { console.error('[email] konfirmimi nuk u dërgua:', err.message); }
    redirect('/hyr?verifiko=1');
  }
  // Pa email të konfiguruar (p.sh. lokalisht): llogaria aktivizohet menjëherë, si më parë
  await signIn('email', { email, password, redirectTo: '/' });
  redirect('/');
}
