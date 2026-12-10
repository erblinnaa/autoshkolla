import { sql, UNIQUE_VIOLATION } from '@/lib/db';
import { getCurrentUser, isInstructor } from '@/lib/user';
import { getCandidateBookings, getInstructorBookings } from '@/lib/queries';
import { parseId, MAX_ACTIVE_BOOKINGS, MAX_BOOKINGS_VIOLATION, ONE_PER_DAY_VIOLATION, ONE_PER_DAY_MESSAGE, LESSON_TIME_ZONE } from '@/lib/validation';
import { hit, tooManyResponse } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';

// GET /api/bookings – rezervimet e mia (kandidati) ose në orët e mia (instruktori)
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Duhet të hysh në llogari.' }, { status: 401 });

  const rows = isInstructor(user)
    ? await getInstructorBookings(user.id)
    : await getCandidateBookings(user.id);
  return Response.json(rows, { headers: { 'Cache-Control': 'no-store' } });
}

// POST /api/bookings { slotId } – kandidati rezervon një orë
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Duhet të hysh në llogari.' }, { status: 401 });
  if (user.role !== 'kandidat') {
    return Response.json({ error: 'Vetëm kandidatët mund të rezervojnë.' }, { status: 403 });
  }
  const limit = await hit('booking', user.id);
  if (!limit.ok) return tooManyResponse(limit.retryAfter);

  const body = await request.json().catch(() => null);
  const slotId = parseId(body?.slotId);
  if (!slotId) return Response.json({ error: 'Ora nuk është e vlefshme.' }, { status: 400 });

  const slots = await sql`SELECT id, starts_at, ends_at FROM lesson_slots WHERE id = ${slotId}`;
  const slot = slots[0];
  if (!slot) return Response.json({ error: 'Ora nuk ekziston.' }, { status: 404 });
  if (new Date(slot.starts_at) <= new Date()) {
    return Response.json({ error: 'Kjo orë ka kaluar.' }, { status: 400 });
  }

  // Kufiri: maksimum 3 rezervime aktive në të ardhmen.
  // Ky kontroll jep mesazh të shpejtë; garancia (edhe me kërkesa paralele) është trigger-i i migrimit 007.
  const [{ count }] = await sql`
    SELECT COUNT(*)::int AS count
    FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id
    WHERE b.candidate_id = ${user.id}
      AND b.status IN ('ne_pritje', 'konfirmuar')
      AND s.starts_at > now()
  `;
  if (count >= MAX_ACTIVE_BOOKINGS) {
    return Response.json(
      { error: `Mund të kesh maksimum ${MAX_ACTIVE_BOOKINGS} rezervime aktive.`, code: 'limit' },
      { status: 409 },
    );
  }

  // Kufiri: vetëm 1 orë në ditë (sipas orës së Kosovës).
  // Mesazh i shpejtë; garancia është trigger-i i migrimit 011.
  const sameDay = await sql`
    SELECT 1 FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id
    WHERE b.candidate_id = ${user.id}
      AND b.status IN ('ne_pritje', 'konfirmuar', 'perfunduar')
      AND (s.starts_at AT TIME ZONE ${LESSON_TIME_ZONE})::date
        = (${slot.starts_at}::timestamptz AT TIME ZONE ${LESSON_TIME_ZONE})::date
  `;
  if (sameDay.length) {
    return Response.json({ error: ONE_PER_DAY_MESSAGE, code: 'limit' }, { status: 409 });
  }

  // Kandidati nuk mund të jetë në dy vetura në të njëjtën kohë
  const clash = await sql`
    SELECT 1 FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id
    WHERE b.candidate_id = ${user.id}
      AND b.status IN ('ne_pritje', 'konfirmuar')
      AND tstzrange(s.starts_at, s.ends_at) && tstzrange(${slot.starts_at}::timestamptz, ${slot.ends_at}::timestamptz)
  `;
  if (clash.length) {
    return Response.json({ error: 'Ke tashmë një orë që mbivendoset me këtë kohë.', code: 'limit' }, { status: 409 });
  }

  try {
    const rows = await sql`
      INSERT INTO bookings (slot_id, candidate_id)
      VALUES (${slotId}, ${user.id})
      RETURNING id, status
    `;
    return Response.json(rows[0], { status: 201 });
  } catch (err) {
    if (err.code === MAX_BOOKINGS_VIOLATION) {
      return Response.json({ error: `Mund të kesh maksimum ${MAX_ACTIVE_BOOKINGS} rezervime aktive.`, code: 'limit' }, { status: 409 });
    }
    if (err.code === ONE_PER_DAY_VIOLATION) {
      return Response.json({ error: ONE_PER_DAY_MESSAGE, code: 'limit' }, { status: 409 });
    }
    // UNIQUE INDEX one_active_booking_per_slot → dikush tjetër e mori
    if (err.code === UNIQUE_VIOLATION) {
      return Response.json(
        { error: 'Kjo orë sapo u rezervua nga dikush tjetër. Zgjidh një tjetër.' },
        { status: 409 },
      );
    }
    throw err;
  }
}
