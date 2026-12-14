import { sql } from '@/lib/db';
import { getCurrentUser } from '@/lib/user';
import { parseId } from '@/lib/validation';

export const dynamic = 'force-dynamic';

// POST /api/favorites { instructorId, favorite: true|false }
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Duhet të hysh në llogari.' }, { status: 401 });
  // Të preferuarit janë veçori e kandidatit (ruhen si candidate_id).
  if (user.role !== 'kandidat') return Response.json({ error: 'Vetëm kandidatët ruajnë instruktorë të preferuar.' }, { status: 403 });

  const body = await request.json().catch(() => null);
  const instructorId = parseId(body?.instructorId);
  if (!instructorId || typeof body?.favorite !== 'boolean') {
    return Response.json({ error: 'Të dhëna të pavlefshme.' }, { status: 400 });
  }

  const instructor = await sql`
    SELECT 1 FROM users WHERE id = ${instructorId} AND role IN ('instruktor', 'admin')
  `;
  if (!instructor.length) return Response.json({ error: 'Instruktori nuk ekziston.' }, { status: 404 });

  if (body.favorite) {
    await sql`
      INSERT INTO favorite_instructors (candidate_id, instructor_id)
      VALUES (${user.id}, ${instructorId})
      ON CONFLICT DO NOTHING
    `;
  } else {
    await sql`
      DELETE FROM favorite_instructors
      WHERE candidate_id = ${user.id} AND instructor_id = ${instructorId}
    `;
  }
  return Response.json({ instructorId, favorite: body.favorite });
}
