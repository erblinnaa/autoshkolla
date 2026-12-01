import { sql } from '@/lib/db';
import { getCurrentUser } from '@/lib/user';
import { parseId } from '@/lib/validation';

/** Anulon një ftesë që ende nuk është përdorur. */
export async function DELETE(_request, { params }) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return Response.json({ error: 'Nuk ke qasje.' }, { status: 403 });
  if (user.is_demo) return Response.json({ error: 'Llogaria demo nuk mund të bëjë ndryshime.' }, { status: 403 });
  const id = parseId((await params).id);
  if (!id) return Response.json({ error: 'ID e pavlefshme.' }, { status: 400 });

  const rows = await sql`UPDATE invites SET revoked_at = now()
                         WHERE id = ${id} AND used_at IS NULL AND revoked_at IS NULL RETURNING id`;
  if (!rows.length) return Response.json({ error: 'Ftesa nuk u gjet ose është përdorur tashmë.' }, { status: 409 });
  return Response.json({ ok: true });
}
