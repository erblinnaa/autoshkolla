import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CHAPTERS, getChapter } from '@/lib/theory';
import Sign from '@/components/Sign';
import Icon from '@/components/Icon';

export function generateStaticParams() {
  return CHAPTERS.map((c) => ({ slug: c.slug }));
}

export default async function ChapterPage({ params }) {
  const { slug } = await params;
  const chapter = getChapter(slug);
  if (!chapter) notFound();
  const index = CHAPTERS.indexOf(chapter);
  const next = CHAPTERS[index + 1];

  return (
    <>
      <Link href="/teoria" className="back"><Icon name="chevronLeft" size={18} />Teoria</Link>
      <div className="page-head">
        <p className="eyebrow">Kapitulli {index + 1}</p>
        <h1 className="title" style={{ marginTop: 4 }}>{chapter.title}</h1>
        <p className="subtitle">{chapter.summary}</p>
      </div>

      {chapter.sections.map((s, i) => (
        <section key={i}>
          {s.heading && <h2 className="section-title">{s.heading}</h2>}
          {s.text && <p className="lesson-text">{s.text}</p>}
          {s.signs && (
            <div className="card list">
              {s.signs.map(([code, name, desc]) => (
                <div key={code} className="card-pad row" style={{ alignItems: 'flex-start', gap: 14 }}>
                  <Sign code={code} size={56} title={name} />
                  <div className="grow">
                    <strong>{name}</strong>
                    <p className="small muted" style={{ marginTop: 2 }}>{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ))}

      <div style={{ marginTop: 24 }}>
        {next ? (
          <Link href={`/teoria/${next.slug}`} className="btn btn-secondary btn-block">
            Kapitulli tjetër: {next.title} <Icon name="chevronRight" size={18} />
          </Link>
        ) : (
          <Link href="/teoria/test/provim" className="btn btn-block">Bëj simulimin e provimit</Link>
        )}
      </div>
    </>
  );
}
