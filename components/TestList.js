'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { scoreKey } from '@/components/Quiz';

const EXAM_ID = 'provim';

export default function TestList({ tests }) {
  const [scores, setScores] = useState({});

  useEffect(() => {
    const s = {};
    for (const t of tests) {
      try { const v = localStorage.getItem(scoreKey(t.id)); if (v) s[t.id] = Number(v); } catch {}
    }
    setScores(s);
  }, [tests]);

  const exam = tests.find((t) => t.id === EXAM_ID);
  const rest = tests.filter((t) => t.id !== EXAM_ID);
  const examScore = exam ? scores[exam.id] : undefined;

  return (
    <>
      {exam && (
        <>
          <Link href={`/teoria/test/${exam.id}`} className="exam-main">
            Fillo simulimin e provimit · {exam.count} pyetje
          </Link>
          <p className="exam-note">
            <span>{exam.description}</span>
            {examScore != null && (
              <span className={`pill ${examScore >= 85 ? 'pill-konfirmuar' : 'pill-ne_pritje'}`}>{examScore}%</span>
            )}
          </p>
        </>
      )}
      <div className="rows">
        {rest.map((t) => {
          const score = scores[t.id];
          return (
            <Link key={t.id} href={`/teoria/test/${t.id}`} className="row-link">
              <span className="grow">
                <strong className="row-title">{t.title}</strong>
                <span className="row-sum">{t.count} pyetje · {t.description}</span>
              </span>
              {score != null && (
                <span className={`pill ${score >= 85 ? 'pill-konfirmuar' : 'pill-ne_pritje'}`}>{score}%</span>
              )}
              <Icon name="chevronRight" className="chev" />
            </Link>
          );
        })}
      </div>
    </>
  );
}
