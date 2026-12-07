'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { scoreKey } from '@/components/Quiz';

const PASS = 85;

// Rezultati i simulimit ruhet në pajisje (localStorage)
export default function TheoryProgress({ practicalDone }) {
  const [exam, setExam] = useState(undefined); // undefined = ende po lexohet

  useEffect(() => {
    try { const v = localStorage.getItem(scoreKey('provim')); setExam(v ? Number(v) : null); } catch { setExam(null); }
  }, []);

  if (exam === undefined) return <div className="th" style={{ minHeight: 44 }} />;

  if (exam === null) {
    return (
      <div className="th">
        <p className="th-line"><strong>Ende pa simulim</strong></p>
        <Link href="/teoria/test/provim" className="link small">Fillo simulimin →</Link>
      </div>
    );
  }

  const ok = exam >= PASS;
  return (
    <div className="th">
      <p className="th-line">
        <strong className="th-score tabular">{exam}%</strong>
        <span className={ok ? 'th-ok' : 'th-low'}>{ok ? `Kaluar · mbi ${PASS}%` : `Nuk kalon · nën ${PASS}%`}</span>
      </p>
      <p className="small muted">
        {ok && practicalDone ? 'Je gati për provim. Fol me instruktorin për datën.' : ok ? 'Teoria në rregull. Përfundo orët praktike.' : `Për provim duhen të paktën ${PASS}%.`}
      </p>
      <Link href="/teoria/test/provim" className="link small">{ok ? 'Ushtro përsëri →' : 'Provo përsëri →'}</Link>
    </div>
  );
}
