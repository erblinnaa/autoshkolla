import { redirect } from 'next/navigation';
import { getCurrentUser, isInstructor } from '@/lib/user';
import InstructorPanel from '@/components/InstructorPanel';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Paneli – Autoshkolla' };

// Java 5 – faqja mbrohet në server sipas rolit
export default async function InstructorPage() {
  const user = await getCurrentUser();
  if (!isInstructor(user)) redirect('/');

  // Kandidatët që e kanë këtë instruktor si kryesor (migrimi 010): progresi dhe ora e radhës (me cilindo instruktor)
  const candidates = await sql`
    SELECT c.id, c.name, c.required_lessons,
      (SELECT COUNT(*) FROM lesson_reports r WHERE r.candidate_id = c.id)::int AS done,
      (SELECT s.starts_at FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id
         WHERE b.candidate_id = c.id AND b.status IN ('ne_pritje','konfirmuar') AND s.starts_at > now()
         ORDER BY s.starts_at LIMIT 1) AS next_at
    FROM users c
    WHERE c.primary_instructor_id = ${user.id} AND c.role = 'kandidat'
    ORDER BY c.name`;

  return (
    <>
      <div className="ora-head">
        <div>
          <h1 className="title">Paneli</h1>
          <p className="subtitle">Kërkesat e kandidatëve dhe orët e tua.</p>
        </div>
      </div>
      <InstructorPanel myCandidates={JSON.parse(JSON.stringify(candidates))} />
    </>
  );
}
