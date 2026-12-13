import Link from 'next/link';
import { ResetForm } from '@/components/EmailForms';
import { resetTokenUsable } from '@/lib/emailVerify';

export const metadata = { title: 'Fjalëkalim i ri – Autoshkolla' };
export const dynamic = 'force-dynamic';

export default async function ResetPage({ params }) {
  const { token } = await params;
  const usable = await resetTokenUsable(token);
  return (
    <div className="auth-wrap">
      <h1 className="title">{usable ? 'Vendos fjalëkalim të ri' : 'Linku nuk vlen më'}</h1>
      {usable ? (
        <div className="card card-pad" style={{ marginTop: 16 }}><ResetForm token={token} /></div>
      ) : (
        <>
          <p className="subtitle" style={{ margin: '4px 0 20px' }}>Linku ka skaduar ose është përdorur tashmë.</p>
          <Link className="btn btn-block" href="/harrova-fjalekalimin">Kërko link të ri</Link>
        </>
      )}
    </div>
  );
}
