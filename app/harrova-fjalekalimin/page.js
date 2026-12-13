import Link from 'next/link';
import { ForgotForm } from '@/components/EmailForms';
import { mailEnabled } from '@/lib/mailer';

export const metadata = { title: 'Harrova fjalëkalimin – Autoshkolla' };
export const dynamic = 'force-dynamic';

export default function ForgotPage() {
  return (
    <div className="auth-wrap">
      <h1 className="title">Harrova fjalëkalimin</h1>
      <p className="subtitle" style={{ margin: '4px 0 20px' }}>
        Shkruaj email-in e llogarisë dhe do të të dërgojmë një link për fjalëkalim të ri.
      </p>
      {mailEnabled()
        ? <div className="card card-pad"><ForgotForm /></div>
        : <div className="notice">Rikthimi i fjalëkalimit nuk është aktiv. Kontakto autoshkollën.</div>}
      <p className="small muted" style={{ textAlign: 'center', marginTop: 16 }}>
        <Link className="link" href="/hyr">Kthehu te hyrja</Link>
      </p>
    </div>
  );
}
