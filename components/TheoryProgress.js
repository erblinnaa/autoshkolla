'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { scoreKey } from '@/components/Quiz';

// Rezultatet e teorisë ruhen në pajisje (localStorage)
export default function TheoryProgress({ practicalDone }) {
  const [exam, setExam] = useState(null);

  useEffect(() => {
    try { const v = localStorage.getItem(scoreKey('provim')); setExam(v ? Number(v) : null); } catch {}
  }, []);

  const theoryOk = exam !== null && exam >= 85;
  const ready = theoryOk && practicalDone;

  return (
    <div className="card-pad">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="small muted">Simulimi i provimit teorik</span>
        <strong className="tabular">{exam === null ? '—' : `${exam}%`}</strong>
      </div>
      <div className="progress" style={{ margin: '8px 0 12px' }}>
        <div style={{ width: `${exam ?? 0}%`, background: theoryOk ? 'var(--ok)' : 'var(--brand)' }} />
      </div>
      <div className={`notice ${ready ? 'notice-ok' : 'notice-neutral'}`} style={{ margin: 0 }}>
        {ready
          ? 'Je gati për provim. Fol me instruktorin për datën.'
          : !theoryOk
            ? <span>Për provim duhet të paktën 85% te <Link className="link" href="/teoria/test/provim">simulimi</Link>.</span>
            : 'Teoria në rregull. Përfundo orët praktike.'}
      </div>
    </div>
  );
}
