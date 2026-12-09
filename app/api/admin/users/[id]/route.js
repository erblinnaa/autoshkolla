import { sql } from '@/lib/db';
import { getCurrentUser } from '@/lib/user';
import { parseId, checkRoleChange, checkRequiredLessons, checkPrimaryInstructor, INSTRUCTOR_RULE_VIOLATION } from '@/lib/validation';

export const dynamic = 'force-dynamic';

// PATCH /api/admin/users/:id { role }
export async function PATCH(request, { params }) {
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return Response.json({ error: 'ID e pavlefshme.' }, { status: 400 });

  const actor = await getCurrentUser();
  if (!actor) return Response.json({ error: 'Duhet të hysh në llogari.' }, { status: 401 });

  const body = await request.json().catch(() => null);

  if (body && 'primaryInstructorId' in body) {
    const c = checkPrimaryInstructor(actor, body.primaryInstructorId);
    if (!c.ok) return Response.json({ error: c.error }, { status: c.httpStatus });
    try {
      // Ndryshimi dhe historiku në një deklaratë; trigger-i (P0005) lejon vetëm instruktorë
      const rows = await sql`
        WITH u AS (
          UPDATE users SET primary_instructor_id = ${c.value}::int
          WHERE id = ${id} AND role = 'kandidat' AND primary_instructor_id IS DISTINCT FROM ${c.value}::int
          RETURNING id, primary_instructor_id
        )
        INSERT INTO instructor_assignments (candidate_id, instructor_id, changed_by, source)
        SELECT id, primary_instructor_id, ${actor.id}, 'admin' FROM u
        RETURNING candidate_id AS id, instructor_id AS primary_instructor_id`;
      if (rows.length) return Response.json(rows[0]);
      const [same] = await sql`SELECT id, primary_instructor_id FROM users WHERE id = ${id} AND role = 'kandidat'`;
      return same ? Response.json(same) : Response.json({ error: 'Kandidati nuk u gjet.' }, { status: 404 });
    } catch (err) {
      if (err.code === INSTRUCTOR_RULE_VIOLATION) return Response.json({ error: 'Instruktori nuk është i vlefshëm.' }, { status: 400 });
      throw err;
    }
  }

  if (body && 'requiredLessons' in body) {
    const c = checkRequiredLessons(actor, body.requiredLessons);
    if (!c.ok) return Response.json({ error: c.error }, { status: c.httpStatus });
    const rows = await sql`UPDATE users SET required_lessons = ${c.value} WHERE id = ${id} AND role = 'kandidat' RETURNING id, required_lessons`;
    if (!rows.length) return Response.json({ error: 'Kandidati nuk u gjet.' }, { status: 404 });
    return Response.json(rows[0]);
  }

  const [target] = await sql`
    SELECT u.role,
      EXISTS (SELECT 1 FROM lesson_slots s WHERE s.instructor_id = u.id AND s.starts_at > now()) AS has_future_slots,
      (SELECT COUNT(*) FROM users WHERE role = 'admin')::int AS admin_count
    FROM users u WHERE u.id = ${id}`;
  if (!target) return Response.json({ error: 'Përdoruesi nuk u gjet.' }, { status: 404 });

  const check = checkRoleChange(actor, id, body?.role, {
    targetRole: target.role, hasFutureSlots: target.has_future_slots, adminCount: target.admin_count,
  });
  if (!check.ok) return Response.json({ error: check.error }, { status: check.httpStatus });

  // Garancia në databazë: të gjitha ndryshimet e roleve serializohen me një bllokim
  // transaksioni; kushtet rikontrollohen pas bllokimit, kështu që dy adminë që veprojnë
  // njëkohësisht nuk mund ta lënë aplikacionin pa admin ose me orë pa instruktor.
  const [, rows] = await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtext('autoshkolla:role-change'))`,
    sql`
      UPDATE users u SET role = ${body.role}
      WHERE u.id = ${id}
        AND NOT (${body.role} = 'kandidat'
                 AND EXISTS (SELECT 1 FROM lesson_slots s WHERE s.instructor_id = u.id AND s.starts_at > now()))
        AND NOT (u.role = 'admin' AND ${body.role} <> 'admin'
                 AND (SELECT COUNT(*) FROM users WHERE role = 'admin') <= 1)
      RETURNING id, role`,
  ]);
  if (!rows.length) {
    return Response.json({ error: 'Ndryshimi u refuzua: gjendja ndryshoi ndërkohë. Rifresko faqen.' }, { status: 409 });
  }
  return Response.json(rows[0]);
}
