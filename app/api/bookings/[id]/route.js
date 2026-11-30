import { sql } from '@/lib/db';
import { getCurrentUser } from '@/lib/user';
import { parseId, checkBookingAction, STATUS_RULE_VIOLATION } from '@/lib/validation';

export const dynamic = 'force-dynamic';

// PATCH /api/bookings/:id { action: 'konfirmo' | 'refuzo' | 'anulo' }
export async function PATCH(request, { params }) {
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return Response.json({ error: 'ID e pavlefshme.' }, { status: 400 });

  const user = await getCurrentUser();
  const body = await request.json().catch(() => null);

  const rows = await sql`
    SELECT b.id, b.status, b.candidate_id, s.instructor_id, s.starts_at
    FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id
    WHERE b.id = ${id}
  `;
  const booking = rows[0] ?? null;

  // Autorizimi bëhet këtu, në server
  const check = checkBookingAction(booking, body?.action, user);
  if (!check.ok) return Response.json({ error: check.error }, { status: check.httpStatus });

  // "AND status = ..." mbron nga dy veprime njëkohësisht
  let updated;
  try {
    updated = await sql`
      UPDATE bookings
      SET status = ${check.newStatus}, updated_at = now()
      WHERE id = ${id} AND status = ${booking.status}
      RETURNING id, status
    `;
  } catch (err) {
    // Trigger-i i databazës (migrimi 006) është mbrojtja përfundimtare
    if (err.code === STATUS_RULE_VIOLATION) return Response.json({ error: err.message }, { status: 409 });
    throw err;
  }
  if (!updated.length) {
    return Response.json({ error: 'Rezervimi u ndryshua ndërkohë. Rifresko.' }, { status: 409 });
  }
  return Response.json(updated[0]);
}
