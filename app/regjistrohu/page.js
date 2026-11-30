import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/user';
import { RegisterForm } from '@/components/EmailForms';

export const metadata = { title: 'Krijo llogari – Autoshkolla' };
export const dynamic = 'force-dynamic';

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect('/');
  return (
    <div className="auth-wrap">
      <h1 className="title">Krijo llogari</h1>
      <p className="subtitle" style={{ marginBottom: 20 }}>Për kandidatët që regjistrohen në autoshkollë.</p>
      <div className="card card-pad"><RegisterForm /></div>
      <p className="small muted" style={{ textAlign: 'center', marginTop: 16 }}>
        Ke llogari? <Link className="link" href="/hyr">Hyr këtu</Link>
      </p>
    </div>
  );
}
