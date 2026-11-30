import { redirect } from 'next/navigation';
import { getCurrentUser, isInstructor } from '@/lib/user';
import MyBookings from '@/components/MyBookings';

export const dynamic = 'force-dynamic';

export default async function BookingsPage() {
  const user = await getCurrentUser();
  if (isInstructor(user)) redirect('/instruktori');

  return (
    <>
      <div className="page-head">
        <h1 className="title">Rezervimet</h1>
        <p className="subtitle">Statusi i orëve të tua të vozitjes.</p>
      </div>
      {user ? <MyBookings /> : <div className="notice"><span><a className="link" href="/hyr?callbackUrl=/rezervimet">Hyr</a> për t'i parë rezervimet.</span></div>}
    </>
  );
}
