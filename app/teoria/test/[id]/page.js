import Link from 'next/link';
import { notFound } from 'next/navigation';
import { TESTS, getTest } from '@/lib/theory';
import Quiz from '@/components/Quiz';
import Icon from '@/components/Icon';

export function generateStaticParams() {
  return TESTS.map((t) => ({ id: t.id }));
}

export default async function TestPage({ params }) {
  const { id } = await params;
  const test = getTest(id);
  if (!test) notFound();

  return (
    <>
      <Link href="/teoria" className="back"><Icon name="chevronLeft" size={18} />Teoria</Link>
      <div className="ora-head">
        <div>
          <h1 className="title">{test.title}</h1>
          <p className="subtitle">{test.description}</p>
        </div>
      </div>
      <Quiz testId={test.id} questions={test.questions} />
    </>
  );
}
