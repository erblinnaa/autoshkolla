'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { scoreKey } from '@/components/Quiz';

export default function TestList({ tests }) {
  const [scores, setScores] = useState({});

  useEffect(() => {
    const s = {};
    for (const t of tests) {
      try { const v = localStorage.getItem(scoreKey(t.id)); if (v) s[t.id] = Number(v); } catch {}
    }
    setScores(s);
  }, [tests]);

  return (
    <div className="card list">
      {tests.map((t) => {
        const score = scores[t.id];
        return (
          <Link key={t.id} href={`/teoria/test/${t.id}`} className="list-link">
            <span className="list-icon"><Icon name="check" /></span>
            <span className="grow">
              <strong>{t.title}</strong>
              <span className="muted small" style={{ display: 'block' }}>{t.count} pyetje · {t.description}</span>
            </span>
            {score != null && (
              <span className={`pill ${score >= 85 ? 'pill-konfirmuar' : 'pill-ne_pritje'}`}>{score}%</span>
            )}
            <Icon name="chevronRight" className="chev" />
          </Link>
        );
      })}
    </div>
  );
}
