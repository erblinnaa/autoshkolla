import { sql, UNIQUE_VIOLATION } from '@/lib/db';
import { getCurrentUser } from '@/lib/user';
import { parseId, validateReport, REPORT_RULE_VIOLATION } from '@/lib/validation';
import { hit, tooManyResponse } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';

async function loadBooking(id) {
  const [b] = await sql`
    SELECT b.id, b.status, b.candidate_id, s.instructor_id, s.starts_at
    FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id WHERE b.id = ${id}`;
  return b ?? null;
}

// POST /api/bookings/:id/report – instruktori e shënon orën si të përfunduar
export async function POST(request, { params }) {
  const id = parseId((await params).id);
  if (!id) return Response.json({ error: 'ID e pavlefshme.' }, { status: 400 });
  const user = await getCurrentUser();
  if (user) {
    const limit = await hit('report', user.id);
    if (!limit.ok) return tooManyResponse(limit.retryAfter);
  }
  const booking = await loadBooking(id);
  const result = validateReport(await request.json().catch(() => null), booking, user);
  if (!result.ok) return Response.json({ error: result.errors.join(' ') }, { status: result.httpStatus });

  const v = result.value;
  try {
    const [row] = await sql`
      INSERT INTO lesson_reports (booking_id, instructor_id, candidate_id, duration_min, skills, rating, notes, to_improve)
      VALUES (${id}, ${user.id}, ${booking.candidate_id}, ${v.duration}, ${v.skills}, ${v.rating}, ${v.notes}, ${v.toImprove})
      RETURNING id`;
    return Response.json(row, { status: 201 });
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) return Response.json({ error: 'Kjo orë është regjistruar tashmë si e përfunduar.' }, { status: 409 });
    if (err.code === REPORT_RULE_VIOLATION) return Response.json({ error: err.message }, { status: 409 });
    throw err;
  }
}
