'use client';

import { useState } from 'react';
import { distanceKm, formatDistance } from '@/lib/geo';

// Java 8 – Geolocation, vetëm pas veprimit të përdoruesit
export default function Distance({ lat, lng }) {
  const [state, setState] = useState({ status: 'idle', text: '' });

  function locate() {
    if (!('geolocation' in navigator)) return setState({ status: 'error', text: 'Pajisja nuk e mbështet lokacionin.' });
    setState({ status: 'loading', text: '' });
    navigator.geolocation.getCurrentPosition(
      (pos) => setState({
        status: 'ok',
        text: `${formatDistance(distanceKm(pos.coords.latitude, pos.coords.longitude, lat, lng))} larg teje`,
      }),
      (err) => setState({
        status: 'error',
        text: err.code === err.PERMISSION_DENIED ? 'Lokacioni nuk u lejua.' : 'Lokacioni nuk u gjet.',
      }),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  if (state.status === 'ok' || state.status === 'error') {
    return <div className="small" style={{ fontWeight: 500, color: state.status === 'error' ? 'var(--danger)' : 'var(--muted)' }}>{state.text}</div>;
  }
  return (
    <button className="link small" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }} onClick={locate} disabled={state.status === 'loading'}>
      {state.status === 'loading' ? 'Duke kërkuar…' : 'Sa larg jam?'}
    </button>
  );
}
