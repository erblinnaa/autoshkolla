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
      <div className="ora-head">
        <div>
          <p className="ch-num">Kapitulli {index + 1}</p>
          <h1 className="title">{chapter.title}</h1>
          <p className="subtitle">{chapter.summary}</p>
        </div>
      </div>

      <div className="lesson">
        {chapter.sections.map((s, i) => (
          <section key={i}>
            {s.heading && <h2 className="lesson-h">{s.heading}</h2>}
            {s.text && <p className="lesson-text">{s.text}</p>}
            {s.signs && (
              <div className="rows">
                {s.signs.map(([code, name, desc]) => (
                  <div key={code} className="sign-row">
                    <Sign code={code} size={56} title={name} />
                    <div>
                      <strong>{name}</strong>
                      <p>{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}

        <div className="lesson-next">
          {next ? (
            <Link href={`/teoria/${next.slug}`} className="btn btn-secondary btn-block next-ch">
              <span>Kapitulli tjetër →</span>
              <small>{next.title}</small>
            </Link>
          ) : (
            <Link href="/teoria/test/provim" className="btn btn-block">Bëj simulimin e provimit</Link>
          )}
        </div>
      </div>
    </>
  );
}
