import { sql, UNIQUE_VIOLATION } from '@/lib/db';
import { getCurrentUser } from '@/lib/user';
import { parseId, validateNewSlot, checkSlotChange, OVERLAP_VIOLATION } from '@/lib/validation';

export const dynamic = 'force-dynamic';

async function load(id) {
  const [slot] = await sql`
    SELECT s.id, s.instructor_id, s.starts_at,
      EXISTS (SELECT 1 FROM bookings b WHERE b.slot_id = s.id AND b.status IN ('ne_pritje','konfirmuar')) AS has_active
    FROM lesson_slots s WHERE s.id = ${id}`;
  return slot ?? null;
}

// PATCH /api/slots/:id – instruktori pronar ndryshon orën (Java 5)
export async function PATCH(request, { params }) {
  const id = parseId((await params).id);
  if (!id) return Response.json({ error: 'ID e pavlefshme.' }, { status: 400 });
  const user = await getCurrentUser();
  const slot = await load(id);
  const check = checkSlotChange(slot, user, slot?.has_active);
  if (!check.ok) return Response.json({ error: check.error }, { status: check.httpStatus });

  const result = validateNewSlot(await request.json().catch(() => null));
  if (!result.ok) return Response.json({ error: result.errors.join(' ') }, { status: 400 });
  const v = result.value;
  try {
    // "AND NOT EXISTS" mbron nga një rezervim që vjen në të njëjtin moment
    const rows = await sql`
      UPDATE lesson_slots SET
        starts_at = ${v.startsAt}, ends_at = ${v.startsAt}::timestamptz + make_interval(mins => ${v.durationMin}),
        duration_min = ${v.durationMin}, category = ${v.category}, meeting_point = ${v.meetingPoint}, lat = ${v.lat}, lng = ${v.lng}
      WHERE id = ${id} AND instructor_id = ${user.id}
        AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.slot_id = ${id} AND b.status IN ('ne_pritje','konfirmuar'))
      RETURNING id`;
    if (!rows.length) return Response.json({ error: 'Ora u rezervua ndërkohë.' }, { status: 409 });
    return Response.json(rows[0]);
  } catch (err) {
    if (err.code === OVERLAP_VIOLATION || err.code === UNIQUE_VIOLATION) {
      return Response.json({ error: 'Kjo kohë mbivendoset me një orë tjetër tënden.' }, { status: 409 });
    }
    throw err;
  }
}

// DELETE /api/slots/:id – vetëm pronari, vetëm pa rezervim aktiv
export async function DELETE(_request, { params }) {
  const id = parseId((await params).id);
  if (!id) return Response.json({ error: 'ID e pavlefshme.' }, { status: 400 });
  const user = await getCurrentUser();
  const slot = await load(id);
  const check = checkSlotChange(slot, user, slot?.has_active);
  if (!check.ok) return Response.json({ error: check.error }, { status: check.httpStatus });

  const rows = await sql`
    DELETE FROM lesson_slots
    WHERE id = ${id} AND instructor_id = ${user.id}
      AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.slot_id = ${id} AND b.status IN ('ne_pritje','konfirmuar'))
    RETURNING id`;
  if (!rows.length) return Response.json({ error: 'Ora u rezervua ndërkohë.' }, { status: 409 });
  return new Response(null, { status: 204 });
}
