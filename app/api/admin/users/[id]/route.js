import { sql } from '@/lib/db';
import { getCurrentUser } from '@/lib/user';
import { parseId, checkRoleChange } from '@/lib/validation';

export const dynamic = 'force-dynamic';

// PATCH /api/admin/users/:id { role }
export async function PATCH(request, { params }) {
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return Response.json({ error: 'ID e pavlefshme.' }, { status: 400 });

  const actor = await getCurrentUser();
  if (!actor) return Response.json({ error: 'Duhet të hysh në llogari.' }, { status: 401 });

  const body = await request.json().catch(() => null);
  const check = checkRoleChange(actor, id, body?.role);
  if (!check.ok) return Response.json({ error: check.error }, { status: check.httpStatus });

  const rows = await sql`UPDATE users SET role = ${body.role} WHERE id = ${id} RETURNING id, role`;
  if (!rows.length) return Response.json({ error: 'Përdoruesi nuk u gjet.' }, { status: 404 });
  return Response.json(rows[0]);
}
