import { redirect } from 'next/navigation';
import { signOut } from '@/auth';
import { getCurrentUser } from '@/lib/user';
import NotificationToggle from '@/components/NotificationToggle';
import LogoutButton from '@/components/LogoutButton';

export const dynamic = 'force-dynamic';

const ROLE_LABEL = { kandidat: 'Kandidat', instruktor: 'Instruktor', admin: 'Administrator' };

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect('/hyr?callbackUrl=/profili');

  return (
    <>
      <div className="page-head">
        <h1 className="title">Profili</h1>
      </div>

      <div className="card list">
        <div className="card-pad row">
          {user.image
            ? <img className="avatar avatar-lg" src={user.image} alt="" referrerPolicy="no-referrer" />
            : <span className="avatar avatar-lg">{user.name.slice(0, 1).toUpperCase()}</span>}
          <div className="grow">
            <strong style={{ display: 'block', fontSize: 17 }}>{user.name}</strong>
            <span className="small muted">{user.email || 'Pa email'}</span>
          </div>
        </div>
        <div className="dl-row" style={{ justifyContent: 'space-between' }}>
          <span className="muted">Roli</span>
          <strong>{ROLE_LABEL[user.role]}{user.is_demo ? ' · demo' : ''}</strong>
        </div>
      </div>

      {user.role !== 'admin' && (
        <>
          <h2 className="section-title">Njoftimet</h2>
          <NotificationToggle showStatus text={user.role === 'instruktor'
            ? 'Merr njoftim kur një kandidat kërkon orë te ti.'
            : 'Merr njoftim kur instruktori e konfirmon orën.'} />
        </>
      )}

      <form action={async () => { 'use server'; await signOut({ redirectTo: '/' }); }} style={{ marginTop: 24 }}>
        <LogoutButton block />
      </form>
    </>
  );
}
