import { redirect } from 'next/navigation';
import { getCurrentUser, isInstructor } from '@/lib/user';
import InstructorPanel from '@/components/InstructorPanel';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Paneli – Autoshkolla' };

// Java 5 – faqja mbrohet në server sipas rolit
export default async function InstructorPage() {
  const user = await getCurrentUser();
  if (!isInstructor(user)) redirect('/');

  return (
    <>
      <div className="ora-head">
        <div>
          <h1 className="title">Paneli</h1>
          <p className="subtitle">Kërkesat e kandidatëve dhe orët e tua.</p>
        </div>
      </div>
      <InstructorPanel />
    </>
  );
}
