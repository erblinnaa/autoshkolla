'use server';

import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { AuthError } from 'next-auth';
import { signIn } from '@/auth';
import { sql, UNIQUE_VIOLATION } from '@/lib/db';
import { hashPassword } from '@/lib/password';
import { validateRegistration, normalizeEmail, parseInstructorChoice, INSTRUCTOR_RULE_VIOLATION } from '@/lib/validation';
import { hit } from '@/lib/ratelimit';
import { clientIpFrom } from '@/lib/ratelimitCore';

const safePath = (p) => { const s = String(p || '/'); return s.startsWith('/') && !s.startsWith('//') ? s : '/'; };

const TOO_MANY = (sec) => ({ error: `Shumë tentativa. Provo përsëri pas ${Math.ceil(sec / 60)} minutash.` });

export async function loginWithEmail(_prev, formData) {
  const email = normalizeEmail(formData.get('email'));
  const ip = clientIpFrom(await headers());
  const byIp = await hit('login-ip', ip);
  const byEmail = await hit('login-email', email || 'bosh');
  if (!byIp.ok || !byEmail.ok) return TOO_MANY(Math.max(byIp.retryAfter, byEmail.retryAfter));

  try {
    await signIn('email', {
      email,
      password: String(formData.get('password') || ''),
      redirectTo: safePath(formData.get('callbackUrl')),
    });
  } catch (err) {
    if (err instanceof AuthError) return { error: 'Email-i ose fjalëkalimi nuk është i saktë.' };
    throw err; // redirect-i i suksesit kalon këtu
  }
}

export async function register(_prev, formData) {
  const limit = await hit('register', clientIpFrom(await headers()));
  if (!limit.ok) return TOO_MANY(limit.retryAfter);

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
        INSERT INTO users (auth_id, name, email, password_hash, primary_instructor_id)
        VALUES (${'email:' + email}, ${name}, ${email}, ${await hashPassword(password)}, ${choice.value})
        RETURNING id, primary_instructor_id
      )
      INSERT INTO instructor_assignments (candidate_id, instructor_id, changed_by, source)
      SELECT id, primary_instructor_id, id, 'regjistrim' FROM u WHERE primary_instructor_id IS NOT NULL`;
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) return { error: 'Ky email ka tashmë llogari. Hyr me fjalëkalimin tënd.' };
    if (err.code === INSTRUCTOR_RULE_VIOLATION) return { error: 'Instruktori i zgjedhur nuk është i vlefshëm. Zgjidh përsëri.' };
    throw err;
  }
  await signIn('email', { email, password, redirectTo: '/' });
  redirect('/');
}
