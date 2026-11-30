import { sql, UNIQUE_VIOLATION } from '@/lib/db';
import { getCurrentUser, isInstructor } from '@/lib/user';
import { getUpcomingSlots } from '@/lib/queries';
import { validateNewSlot, OVERLAP_VIOLATION } from '@/lib/validation';

export const dynamic = 'force-dynamic';

// GET /api/slots – lista që lexohet çdo 5 sekonda (polling, Java 10)
export async function GET() {
  const user = await getCurrentUser();
  const slots = await getUpcomingSlots(user?.id ?? null);
  return Response.json(slots, { headers: { 'Cache-Control': 'no-store' } });
}

// POST /api/slots – instruktori krijon një orë të re
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Duhet të hysh në llogari.' }, { status: 401 });
  if (!isInstructor(user)) {
    return Response.json({ error: 'Vetëm instruktorët krijojnë orë.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const result = validateNewSlot(body);
  if (!result.ok) return Response.json({ error: result.errors.join(' ') }, { status: 400 });

  const v = result.value;
  try {
    const rows = await sql`
      INSERT INTO lesson_slots (instructor_id, starts_at, ends_at, duration_min, category, meeting_point, lat, lng)
      VALUES (${user.id}, ${v.startsAt}, ${v.startsAt}::timestamptz + make_interval(mins => ${v.durationMin}),
              ${v.durationMin}, ${v.category}, ${v.meetingPoint}, ${v.lat}, ${v.lng})
      RETURNING id
    `;
    return Response.json({ id: rows[0].id }, { status: 201 });
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION || err.code === OVERLAP_VIOLATION) {
      return Response.json({ error: 'Kjo orë mbivendoset me një orë tjetër tënden.' }, { status: 409 });
    }
    throw err;
  }
}
