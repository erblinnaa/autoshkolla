'use server';

import { redirect } from 'next/navigation';
import { AuthError } from 'next-auth';
import { signIn } from '@/auth';
import { sql, UNIQUE_VIOLATION } from '@/lib/db';
import { hashPassword } from '@/lib/password';
import { validateRegistration, normalizeEmail } from '@/lib/validation';

const safePath = (p) => { const s = String(p || '/'); return s.startsWith('/') && !s.startsWith('//') ? s : '/'; };

export async function loginWithEmail(_prev, formData) {
  try {
    await signIn('email', {
      email: normalizeEmail(formData.get('email')),
      password: String(formData.get('password') || ''),
      redirectTo: safePath(formData.get('callbackUrl')),
    });
  } catch (err) {
    if (err instanceof AuthError) return { error: 'Email-i ose fjalëkalimi nuk është i saktë.' };
    throw err; // redirect-i i suksesit kalon këtu
  }
}

export async function register(_prev, formData) {
  const result = validateRegistration({
    name: formData.get('name'), email: formData.get('email'), password: formData.get('password'),
  });
  if (!result.ok) return { error: result.errors.join(' ') };
  const { name, email, password } = result.value;

  try {
    await sql`INSERT INTO users (auth_id, name, email, password_hash)
              VALUES (${'email:' + email}, ${name}, ${email}, ${await hashPassword(password)})`;
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) return { error: 'Ky email ka tashmë llogari. Hyr me fjalëkalimin tënd.' };
    throw err;
  }
  await signIn('email', { email, password, redirectTo: '/' });
  redirect('/');
}
