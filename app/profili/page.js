import { redirect } from 'next/navigation';
import { signOut } from '@/auth';
import { getCurrentUser } from '@/lib/user';
import NotificationToggle from '@/components/NotificationToggle';
import LogoutButton from '@/components/LogoutButton';
import { initials } from '@/lib/initials';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Profili – Autoshkolla' };

const ROLE_LABEL = { kandidat: 'Kandidat', instruktor: 'Instruktor', admin: 'Administrator' };

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect('/hyr?callbackUrl=/profili');

  return (
    <>
      <div className="ora-head">
        <div>
          <h1 className="title">Profili</h1>
          <p className="subtitle">Të dhënat e llogarisë dhe njoftimet.</p>
        </div>
      </div>

      <div className="t-cols">
        <section className="t-main" aria-labelledby="p-acc">
          <div className="t-head"><h2 id="p-acc">Llogaria</h2></div>
          <div className="rows">
            <div className="row-link prof-id">
              {user.image
                ? <img className="avatar avatar-lg" src={user.image} alt="" referrerPolicy="no-referrer" />
                : <span className="avatar avatar-lg">{initials(user.name)}</span>}
              <div className="grow">
                <strong className="row-title">{user.name}</strong>
                <span className="row-sum">{user.email || 'Pa email'}</span>
              </div>
            </div>
            <div className="row-link prof-row">
              <span className="muted">Roli</span>
              <strong>{ROLE_LABEL[user.role]}{user.is_demo ? ' · demo' : ''}</strong>
            </div>
          </div>
        </section>

        <aside className="t-side" aria-label="Njoftimet dhe dalja">
          {user.role !== 'admin' && (
            <section aria-labelledby="p-notif">
              <div className="t-head"><h2 id="p-notif">Njoftimet</h2></div>
              <div style={{ marginTop: 12 }}>
                <NotificationToggle showStatus text={user.role === 'instruktor'
                  ? 'Merr njoftim kur një kandidat kërkon orë te ti.'
                  : 'Merr njoftim kur instruktori e konfirmon orën.'} />
              </div>
            </section>
          )}
          <form action={async () => { 'use server'; await signOut({ redirectTo: '/' }); }} style={{ marginTop: user.role !== 'admin' ? 24 : 0 }}>
            <LogoutButton block />
          </form>
        </aside>
      </div>
    </>
  );
}
