import { sql } from '@/lib/db';
import { getCurrentUser } from '@/lib/user';
import { checkInviteCreate } from '@/lib/validation';
import { newInviteToken, hashInviteToken, INVITE_DAYS } from '@/lib/invites';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' };

/** Ftesat që ende nuk janë përdorur ose anuluar. */
export async function GET() {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return Response.json({ error: 'Nuk ke qasje.' }, { status: 403 });
  const rows = await sql`
    SELECT id, email, created_at, expires_at FROM invites
    WHERE used_at IS NULL AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 50`;
  return Response.json(user.is_demo ? rows.map((r) => ({ ...r, email: '•••@•••' })) : rows, { headers: NO_STORE });
}

/** Krijon ftesë të re; linku kthehet vetëm një herë. */
export async function POST(request) {
  const actor = await getCurrentUser();
  const body = await request.json().catch(() => null);
  const check = checkInviteCreate(actor, body?.email);
  if (!check.ok) return Response.json({ error: check.error }, { status: check.httpStatus });
  const email = check.value;

  const [existing] = await sql`SELECT role FROM users WHERE lower(email) = ${email} AND role IN ('instruktor','admin') LIMIT 1`;
  if (existing) return Response.json({ error: 'Ky email i përket tashmë një instruktori ose administratori.' }, { status: 409 });

  const token = newInviteToken();
  // Ftesat e vjetra të hapura për të njëjtin email anulohen, që të mbetet vetëm një link i vlefshëm.
  const [, [invite]] = await sql.transaction([
    sql`UPDATE invites SET revoked_at = now() WHERE email = ${email} AND used_at IS NULL AND revoked_at IS NULL`,
    sql`INSERT INTO invites (token_hash, email, created_by, expires_at)
        VALUES (${hashInviteToken(token)}, ${email}, ${actor.id}, now() + make_interval(days => ${INVITE_DAYS}))
        RETURNING id, email, created_at, expires_at`,
  ]);
  const link = `${new URL(request.url).origin}/ftesa/${token}`;
  return Response.json({ invite, link }, { status: 201, headers: NO_STORE });
}
