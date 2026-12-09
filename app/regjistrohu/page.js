import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/user';
import { sql } from '@/lib/db';
import { RegisterForm } from '@/components/EmailForms';

export const metadata = { title: 'Krijo llogari – Autoshkolla' };
export const dynamic = 'force-dynamic';

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect('/');
  const instructors = await sql`SELECT id, name FROM users WHERE role = 'instruktor' ORDER BY name`;
  return (
    <div className="auth-wrap">
      <h1 className="title">Krijo llogari</h1>
      <p className="subtitle" style={{ marginBottom: 20 }}>Për kandidatët që regjistrohen në autoshkollë.</p>
      <div className="card card-pad"><RegisterForm instructors={JSON.parse(JSON.stringify(instructors))} /></div>
      <p className="small muted" style={{ textAlign: 'center', marginTop: 16 }}>
        Ke llogari? <Link className="link" href="/hyr">Hyr këtu</Link>
      </p>
    </div>
  );
}
