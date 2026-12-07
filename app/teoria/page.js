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
      <div className="ora-head">
        <div>
          <h1 className="title">Teoria</h1>
          <p className="subtitle">Mëso rregullat dhe ushtro për provimin. Funksionon edhe pa internet.</p>
        </div>
      </div>

      <div className="t-cols">
        <section className="t-main" aria-labelledby="t-lessons">
          <div className="t-head">
            <h2 id="t-lessons">Mësimet</h2>
            <span>{CHAPTERS.length} kapituj</span>
          </div>
          <div className="rows">
            {CHAPTERS.map((c, i) => (
              <Link key={c.slug} href={`/teoria/${c.slug}`} className="row-link">
                <Sign code={COVER[c.slug]} size={38} />
                <span className="grow">
                  <small className="row-kicker">Kapitulli {i + 1}</small>
                  <strong className="row-title">{c.title}</strong>
                  <span className="row-sum">{c.summary}</span>
                </span>
                <Icon name="chevronRight" className="chev" />
              </Link>
            ))}
          </div>
        </section>

        <section className="t-side" aria-labelledby="t-tests">
          <div className="t-head">
            <h2 id="t-tests">Testet</h2>
          </div>
          <TestList tests={TESTS.map(({ id, title, description, questions }) => ({ id, title, description, count: questions.length }))} />
        </section>
      </div>
    </>
  );
}
