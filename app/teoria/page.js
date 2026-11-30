import Link from 'next/link';
import { CHAPTERS, TESTS } from '@/lib/theory';
import Sign from '@/components/Sign';
import Icon from '@/components/Icon';
import TestList from '@/components/TestList';

export const metadata = { title: 'Teoria – Autoshkolla' };

const COVER = { 'shenjat-e-rrezikut': 'rrezik', 'shenjat-e-ndalimit': 'ndalim-hyrje', perparesia: 'jep-perparesi', siguria: 'parking' };

export default function TheoryPage() {
  return (
    <>
      <div className="page-head">
        <h1 className="title">Teoria</h1>
        <p className="subtitle">Mëso rregullat dhe ushtro për provimin. Funksionon edhe pa internet.</p>
      </div>

      <h2 className="section-title" style={{ marginTop: 0 }}>Mësimet <small>{CHAPTERS.length} kapituj</small></h2>
      <div className="card list">
        {CHAPTERS.map((c, i) => (
          <Link key={c.slug} href={`/teoria/${c.slug}`} className="list-link">
            <Sign code={COVER[c.slug]} size={36} />
            <span className="grow">
              <span className="muted small">Kapitulli {i + 1}</span>
              <strong style={{ display: 'block' }}>{c.title}</strong>
            </span>
            <Icon name="chevronRight" className="chev" />
          </Link>
        ))}
      </div>

      <h2 className="section-title">Testet</h2>
      <TestList tests={TESTS.map(({ id, title, description, questions }) => ({ id, title, description, count: questions.length }))} />
    </>
  );
}
