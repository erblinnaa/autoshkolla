import SlotList from '@/components/SlotList';
import { getCurrentUser } from '@/lib/user';
import { getUpcomingSlots, getCandidateBookings } from '@/lib/queries';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Oraret – Autoshkolla' };

export default async function SlotsPage() {
  const user = await getCurrentUser();
  const isCandidate = user?.role === 'kandidat';
  const [slots, bookings, mine] = await Promise.all([
    getUpcomingSlots(user?.id ?? null),
    isCandidate ? getCandidateBookings(user.id) : Promise.resolve(null),
    // Instruktori kryesor i kandidatit (migrimi 010); vetëm filtër pamjeje, jo rregull rezervimi
    isCandidate
      ? sql`SELECT i.id, i.name FROM users u JOIN users i ON i.id = u.primary_instructor_id WHERE u.id = ${user.id}`
      : Promise.resolve([]),
  ]);

  return (
    <SlotList
      initialSlots={JSON.parse(JSON.stringify(slots))}
      initialBookings={bookings ? JSON.parse(JSON.stringify(bookings)) : null}
      canFavorite={isCandidate}
      role={user?.role ?? null}
      nowIso={new Date().toISOString()}
      myInstructor={mine[0] ? { id: mine[0].id, name: mine[0].name } : null}
    />
  );
}
