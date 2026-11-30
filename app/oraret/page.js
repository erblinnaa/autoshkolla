import SlotList from '@/components/SlotList';
import { getCurrentUser } from '@/lib/user';
import { getUpcomingSlots } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function SlotsPage() {
  const user = await getCurrentUser();
  const slots = await getUpcomingSlots(user?.id ?? null);

  return (
    <>
      <div className="page-head">
        <h1 className="title">Oraret</h1>
        <p className="subtitle">Zgjidh një orë vozitjeje dhe rezervoje.</p>
      </div>
      <SlotList initialSlots={JSON.parse(JSON.stringify(slots))} canFavorite={user?.role === 'kandidat'} />
    </>
  );
}
