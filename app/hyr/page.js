import { redirect } from 'next/navigation';
import { signIn, loginOptions, DEMO_ACCOUNTS } from '@/auth';
import { getCurrentUser } from '@/lib/user';
import Icon from '@/components/Icon';
import Link from 'next/link';
import { LoginForm } from '@/components/EmailForms';
import { mailEnabled } from '@/lib/mailer';

export const metadata = { title: 'Hyr – Autoshkolla' };
export const dynamic = 'force-dynamic';

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export default async function LoginPage({ searchParams }) {
  const params = await searchParams;
  const error = params.error;
  // Lejo vetëm adresa brenda aplikacionit (mbrojtje nga open redirect)
  const raw = String(params.callbackUrl || '/');
  const callbackUrl = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';
  if (await getCurrentUser()) redirect(callbackUrl);

  const go = (provider) => async () => {
    'use server';
    await signIn(provider, { redirectTo: callbackUrl });
  };
  const demo = (role) => async () => {
    'use server';
    await signIn('demo', { role, redirectTo: '/' });
  };

  return (
    <div className="auth-wrap">
      <h1 className="title">Hyr në llogari</h1>
      <p className="subtitle" style={{ marginBottom: 20 }}>Rezervo orët, ndiq progresin dhe ushtro teorinë.</p>

      {error && <div className="notice notice-error">Hyrja nuk u krye. Provo përsëri.</div>}
      {params.verifiko && <div className="notice">Llogaria u krijua. Të dërguam një email: kliko linkun për ta konfirmuar, pastaj hyr këtu.</div>}
      {params.verifikuar && <div className="notice">Email-i u konfirmua ✓ Tani mund të hysh.</div>}
      {params.rivendosur && <div className="notice">Fjalëkalimi u ndryshua ✓ Hyr me fjalëkalimin e ri.</div>}

      <div className="card card-pad"><LoginForm callbackUrl={callbackUrl} /></div>
      {mailEnabled() && (
        <p className="small" style={{ textAlign: 'right', margin: '10px 2px 0' }}>
          <Link className="link" href="/harrova-fjalekalimin">Harrova fjalëkalimin</Link>
        </p>
      )}
      <p className="small muted" style={{ textAlign: 'center', margin: '14px 0 18px' }}>
        Kandidat i ri? <Link className="link" href="/regjistrohu">Krijo llogari</Link>
      </p>

      {(loginOptions.google || loginOptions.github) && <div className="divider"><span>ose</span></div>}
      <div className="stack-10">
        {loginOptions.google && (
          <form action={go('google')}>
            <button className="btn btn-secondary btn-block"><GoogleLogo /> Vazhdo me Google</button>
          </form>
        )}
        {loginOptions.github && (
          <form action={go('github')}>
            <button className="btn btn-secondary btn-block"><Icon name="github" size={18} /> Vazhdo me GitHub</button>
          </form>
        )}
      </div>

      {loginOptions.demo && (
        <>
          <div className="t-head" style={{ marginTop: 32 }}><h2>Llogari demo</h2><span>vetëm për prezantim</span></div>
          <div className="rows">
            {Object.entries(DEMO_ACCOUNTS).map(([role, acc]) => (
              <form key={role} action={demo(role)}>
                <button className="row-link row-btn">
                  <span className="list-icon"><Icon name={role === 'admin' ? 'panel' : role === 'instruktor' ? 'car' : 'user'} size={18} /></span>
                  <span className="grow"><strong>{acc.name}</strong><span className="small muted" style={{ display: 'block', textTransform: 'capitalize' }}>{role}</span></span>
                  <Icon name="chevronRight" className="chev" />
                </button>
              </form>
            ))}
          </div>
        </>
      )}

      <p className="small muted" style={{ textAlign: 'center', marginTop: 20 }}>
        Duke vazhduar, pranon kushtet e përdorimit të autoshkollës.
      </p>
    </div>
  );
}
