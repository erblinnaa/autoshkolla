import SlotList from '@/components/SlotList';
import { getCurrentUser } from '@/lib/user';
import { getUpcomingSlots, getCandidateBookings } from '@/lib/queries';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Oraret – Autoshkolla' };

export default async function SlotsPage() {
  const user = await getCurrentUser();
  const isCandidate = user?.role === 'kandidat';
  const [slots, bookings] = await Promise.all([
    getUpcomingSlots(user?.id ?? null),
    isCandidate ? getCandidateBookings(user.id) : Promise.resolve(null),
  ]);

  return (
    <SlotList
      initialSlots={JSON.parse(JSON.stringify(slots))}
      initialBookings={bookings ? JSON.parse(JSON.stringify(bookings)) : null}
      canFavorite={isCandidate}
      role={user?.role ?? null}
      nowIso={new Date().toISOString()}
    />
  );
}
