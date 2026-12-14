// @ts-check
'use server';

import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { signIn } from '@/auth';
import { sql, UNIQUE_VIOLATION } from '@/lib/db';
import { hashPassword } from '@/lib/password';
import { validateRegistration, normalizeEmail } from '@/lib/validation';
import { getCurrentUser } from '@/lib/user';
import { hashInviteToken } from '@/lib/invites';
import { hit } from '@/lib/ratelimit';
import { clientIpFrom, limitError } from '@/lib/ratelimitCore';

const INVALID = { error: 'Kjo ftesë nuk është më e vlefshme. Kërkoji autoshkollës një link të ri.' };

/**
 * Instruktori i ri krijon llogarinë me email-in e ftesës.
 * @param {string} token
 * @param {unknown} _prev
 * @param {FormData} formData
 */
export async function acceptInviteNew(token, _prev, formData) {
  const limit = await hit('invite', clientIpFrom(await headers()));
  if (!limit.ok) return limitError(limit);

  const hash = hashInviteToken(token);
  const [invite] = await sql`SELECT email FROM invites WHERE token_hash = ${hash}`;
  if (!invite) return INVALID;

  const result = validateRegistration({
    name: formData.get('name'), email: invite.email, password: formData.get('password'),
  });
  if (!result.ok) return { error: result.errors.join(' ') };
  const { name, email, password } = result.value;

  // Një deklaratë e vetme: ftesa shënohet e përdorur VETËM nëse llogaria krijohet.
  // Nëse email-i ekziston (23505), e gjithë deklarata kthehet mbrapa dhe ftesa mbetet e vlefshme.
  let created;
  try {
    [created] = await sql`
      WITH inv AS (
        UPDATE invites SET used_at = now()
        WHERE token_hash = ${hash} AND used_at IS NULL AND revoked_at IS NULL AND expires_at > now()
        RETURNING id
      ), u AS (
        -- Ftesa erdhi te ky email, prandaj email-i konsiderohet i konfirmuar (migrimi 012)
        INSERT INTO users (auth_id, name, email, password_hash, role, email_verified_at)
        SELECT ${'email:' + email}, ${name}, ${email}, ${await hashPassword(password)}, 'instruktor', now() FROM inv
        RETURNING id
      )
      SELECT u.id FROM u`;
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) return { error: 'Ky email ka tashmë llogari. Hyr me të dhe hape përsëri linkun e ftesës.' };
    throw err;
  }
  if (!created) return INVALID;
  await sql`UPDATE invites SET used_by = ${created.id} WHERE token_hash = ${hash}`;

  await signIn('email', { email, password, redirectTo: '/instruktori' });
  redirect('/instruktori');
}

/**
 * Përdoruesi i kyçur (p.sh. me Google) e pranon ftesën me llogarinë ekzistuese.
 * @param {string} token
 */
export async function acceptInviteExisting(token) {
  const user = await getCurrentUser();
  if (!user) redirect(`/hyr?callbackUrl=${encodeURIComponent('/ftesa/' + token)}`);
  if (user.is_demo) return { error: 'Llogaria demo nuk mund të pranojë ftesa.' };
  if (user.role !== 'kandidat') return { error: 'Llogaria jote e ka tashmë rolin e stafit.' };

  const rows = await sql`
    WITH inv AS (
      UPDATE invites SET used_at = now(), used_by = ${user.id}
      WHERE token_hash = ${hashInviteToken(token)}
        AND used_at IS NULL AND revoked_at IS NULL AND expires_at > now()
        AND email = ${normalizeEmail(user.email)}
        AND NOT EXISTS (SELECT 1 FROM bookings WHERE candidate_id = ${user.id} AND status IN ('ne_pritje','konfirmuar'))
      RETURNING id
    )
    UPDATE users SET role = 'instruktor'
    WHERE id = ${user.id} AND role = 'kandidat' AND EXISTS (SELECT 1 FROM inv)
    RETURNING id`;
  if (!rows.length) {
    const [active] = await sql`SELECT 1 FROM bookings WHERE candidate_id = ${user.id} AND status IN ('ne_pritje','konfirmuar') LIMIT 1`;
    if (active) return { error: 'Ke rezervime aktive si kandidat. Anuloji ose prit të përfundojnë, pastaj prano ftesën.' };
    return INVALID;
  }
  redirect('/instruktori');
}
