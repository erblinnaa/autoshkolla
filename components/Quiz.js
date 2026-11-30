'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Sign from '@/components/Sign';

const KEYS = ['A', 'B', 'C', 'D'];
export const scoreKey = (id) => `autoshkolla:score:${id}`;

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function Quiz({ testId, questions: source }) {
  const [questions, setQuestions] = useState(source);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState([]);
  const [best, setBest] = useState(null);

  useEffect(() => {
    setQuestions(shuffle(source));
    try { setBest(Number(localStorage.getItem(scoreKey(testId))) || null); } catch {}
  }, [source, testId]);

  const finished = index >= questions.length;
  const percent = Math.round((score / questions.length) * 100);

  useEffect(() => {
    if (!finished || (best !== null && percent <= best)) return;
    setBest(percent);
    try { localStorage.setItem(scoreKey(testId), String(percent)); } catch {}
  }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps

  function restart() {
    setQuestions(shuffle(source));
    setIndex(0); setScore(0); setPicked(null); setMistakes([]);
  }

  if (finished) {
    const passed = percent >= 85;
    return (
      <>
        <div className="card card-pad" style={{ textAlign: 'center' }}>
          <p className="eyebrow">Rezultati</p>
          <div className="score tabular">{percent}%</div>
          <p className="muted">{score} nga {questions.length} të sakta</p>
          <div className={`notice ${passed ? 'notice-ok' : 'notice-neutral'}`} style={{ marginTop: 16, justifyContent: 'center' }}>
            {passed ? 'E kalove. Je në rrugë të mirë.' : 'Për të kaluar duhen të paktën 85%.'}
          </div>
          {best !== null && <p className="small muted">Më i miri yt: {best}%</p>}
          <div className="grid-2" style={{ marginTop: 16 }}>
            <Link href="/teoria" className="btn btn-secondary">Teoria</Link>
            <button className="btn" onClick={restart}>Provo përsëri</button>
          </div>
        </div>

        {mistakes.length > 0 && (
          <>
            <h2 className="section-title">Gabimet ({mistakes.length})</h2>
            <div className="card list">
              {mistakes.map((q, i) => (
                <div key={i} className="card-pad row" style={{ alignItems: 'flex-start' }}>
                  {q.sign && <Sign code={q.sign} size={44} />}
                  <div className="grow">
                    <strong>{q.question}</strong>
                    <div className="small" style={{ color: 'var(--ok)', marginTop: 4 }}>{q.options[q.correct]}</div>
                    {q.explanation && <div className="small muted">{q.explanation}</div>}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </>
    );
  }

  const q = questions[index];
  const choose = (i) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.correct) setScore((s) => s + 1);
    else setMistakes((m) => [...m, q]);
  };

  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="small muted tabular">Pyetja {index + 1} / {questions.length}</span>
        <span className="small muted tabular">{score} të sakta</span>
      </div>
      <div className="progress"><div style={{ width: `${(index / questions.length) * 100}%` }} /></div>

      {q.sign && (
        <div className="sign-frame"><Sign code={q.sign} size={120} /></div>
      )}
      <h2 className="question">{q.question}</h2>
      {q.options.map((opt, i) => {
        const cls = picked === null ? '' : i === q.correct ? ' correct' : picked === i ? ' wrong' : '';
        return (
          <button key={i} className={`option${cls}`} onClick={() => choose(i)} disabled={picked !== null}>
            <span className="key">{KEYS[i]}</span>{opt}
          </button>
        );
      })}

      {picked !== null && (
        <>
          {q.explanation && <p className="explain">{q.explanation}</p>}
          <button className="btn btn-block" onClick={() => { setIndex(index + 1); setPicked(null); }}>
            {index + 1 < questions.length ? 'Vazhdo' : 'Shiko rezultatin'}
          </button>
        </>
      )}
    </div>
  );
}
