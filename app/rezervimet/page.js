import { redirect } from 'next/navigation';
import { getCurrentUser, isInstructor } from '@/lib/user';
import MyBookings from '@/components/MyBookings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Rezervimet – Autoshkolla' };

export default async function BookingsPage() {
  const user = await getCurrentUser();
  if (isInstructor(user)) redirect('/instruktori');

  return (
    <>
      <div className="ora-head">
        <div>
          <h1 className="title">Rezervimet</h1>
          <p className="subtitle">Statusi i orëve të tua të vozitjes.</p>
        </div>
      </div>
      {user
        ? <MyBookings />
        : <div className="notice" style={{ marginTop: 24 }}><span><a className="link" href="/hyr?callbackUrl=/rezervimet">Hyr</a> për t'i parë rezervimet.</span></div>}
    </>
  );
}
