import { sql } from '@/lib/db';
import { getCurrentUser, isInstructor } from '@/lib/user';

export const dynamic = 'force-dynamic';

// GET /api/instructor/lessons – orët e instruktorit (7 ditët e fundit + të ardhshmet)
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Duhet të hysh në llogari.' }, { status: 401 });
  if (!isInstructor(user)) return Response.json({ error: 'Vetëm për instruktorët.' }, { status: 403 });

  const rows = await sql`
    SELECT s.id, s.starts_at, s.ends_at, s.duration_min, s.category, s.meeting_point, s.lat, s.lng,
           b.id AS booking_id, b.status AS booking_status, c.name AS candidate_name,
           (r.id IS NOT NULL) AS has_report
    FROM lesson_slots s
    LEFT JOIN bookings b ON b.slot_id = s.id AND b.status IN ('ne_pritje', 'konfirmuar', 'perfunduar')
    LEFT JOIN users c ON c.id = b.candidate_id
    LEFT JOIN lesson_reports r ON r.booking_id = b.id
    WHERE s.instructor_id = ${user.id} AND s.starts_at > now() - interval '7 days'
    ORDER BY s.starts_at`;
  return Response.json(rows, { headers: { 'Cache-Control': 'no-store' } });
}
