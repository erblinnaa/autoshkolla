'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';

export default function BookButton({ slotId, initiallyTaken }) {
  const router = useRouter();
  const [state, setState] = useState(initiallyTaken ? 'taken' : 'idle'); // idle | loading | done | taken
  const [message, setMessage] = useState('');

  async function book() {
    if (!navigator.onLine) return setMessage('Je offline. Rezervimi kërkon lidhje me internet.');
    setState('loading');
    setMessage('');
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slotId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setState(res.status === 409 ? 'taken' : 'idle');
        return setMessage(data.error || 'Diçka shkoi keq. Provo përsëri.');
      }
      setState('done');
      router.refresh();
    } catch {
      setState('idle');
      setMessage('Lidhja dështoi. Kontrollo internetin dhe provo përsëri.');
    }
  }

  if (state === 'done') {
    return (
      <>
        <div className="notice notice-ok"><Icon name="check" size={18} />Kërkesa u dërgua. Do të njoftohesh kur instruktori ta konfirmojë.</div>
        <Link href="/rezervimet" className="btn btn-block">Rezervimet e mia</Link>
      </>
    );
  }

  return (
    <>
      {message && <div className="notice notice-error">{message}</div>}
      <button className="btn btn-block" onClick={book} disabled={state !== 'idle'}>
        {state === 'loading' ? 'Duke rezervuar…' : state === 'taken' ? 'Ora është e zënë' : 'Rezervo orën'}
      </button>
    </>
  );
}
