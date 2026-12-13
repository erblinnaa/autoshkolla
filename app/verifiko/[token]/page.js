import Link from 'next/link';
import { verifyEmailToken } from '@/lib/emailVerify';

export const metadata = { title: 'Konfirmimi i email-it – Autoshkolla' };
export const dynamic = 'force-dynamic';

export default async function VerifyPage({ params }) {
  const { token } = await params;
  const ok = await verifyEmailToken(token);
  return (
    <div className="auth-wrap">
      <h1 className="title">{ok ? 'Email-i u konfirmua ✓' : 'Linku nuk vlen më'}</h1>
      <p className="subtitle" style={{ margin: '4px 0 20px' }}>
        {ok
          ? 'Llogaria jote është aktive. Tani mund të hysh dhe të rezervosh orë.'
          : 'Linku ka skaduar ose është përdorur tashmë. Provo të hysh: nëse email-i nuk është konfirmuar, mund të kërkosh link të ri.'}
      </p>
      <Link className="btn btn-block" href={ok ? '/hyr?verifikuar=1' : '/hyr'}>Hyr në llogari</Link>
    </div>
  );
}
