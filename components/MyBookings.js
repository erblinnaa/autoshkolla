'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import NotificationToggle from '@/components/NotificationToggle';
import { formatDateTime, formatDayLabel, formatEndTime, formatTime } from '@/lib/format';
import { STATUS_LABELS, ACTIVE_STATUSES, SKILLS } from '@/lib/validation';
import { showNotification, findStatusChanges } from '@/lib/notify';

const POLL_MS = 5000;
const CACHE_KEY = 'autoshkolla:my-bookings';
const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch { return null; } };
const saveCache = (v) => { try { localStorage.setItem(CACHE_KEY, JSON.stringify(v)); } catch {} };

export default function MyBookings() {
  const [bookings, setBookings] = useState(null);
  const [offline, setOffline] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('upcoming');
  const [confirmId, setConfirmId] = useState(null);
  const lastRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/bookings', { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const data = await res.json();
      // Java 11 – njoftim kur instruktori përgjigjet
      for (const c of findStatusChanges(lastRef.current, data)) {
        const when = formatDateTime(c.booking.starts_at);
        if (c.to === 'konfirmuar') showNotification('Ora u konfirmua', `${when} me ${c.booking.instructor_name}`);
        if (c.to === 'refuzuar') showNotification('Ora nuk u pranua', `${when}. Zgjidh një orar tjetër.`);
      }
      lastRef.current = data;
      setBookings(data);
      setOffline(false);
      const now = new Date().toISOString();
      setSavedAt(now);
      saveCache({ data, savedAt: now });
    } catch {
      // Java 6 – kopja e fundit offline
      setOffline(true);
      const cached = readCache();
      if (cached && !lastRef.current) { setBookings(cached.data); setSavedAt(cached.savedAt); }
      else if (!lastRef.current) setBookings([]);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  async function cancel(id) {
    setError('');
    setConfirmId(null);
    try {
      const res = await fetch(`/api/bookings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'anulo' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Anulimi dështoi.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (bookings === null) return <p className="muted">Duke u ngarkuar…</p>;

  const now = new Date();
  const upcoming = bookings
    .filter((b) => new Date(b.starts_at) > now && ACTIVE_STATUSES.includes(b.status))
    .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
  const history = bookings.filter((b) => !upcoming.includes(b));
  const list = tab === 'upcoming' ? upcoming : history;

  return (
    <>
      <NotificationToggle />
      {offline && (
        <div className="notice notice-neutral">
          <Icon name="offline" size={18} />
          Je offline.{savedAt ? ` Të dhënat nga ${formatDateTime(savedAt)}.` : ''}
        </div>
      )}
      {error && <div className="notice notice-error">{error}</div>}

      <div className="segmented" role="group">
        <button aria-pressed={tab === 'upcoming'} onClick={() => setTab('upcoming')}>Të ardhshme ({upcoming.length})</button>
        <button aria-pressed={tab === 'history'} onClick={() => setTab('history')}>Historiku</button>
      </div>

      {list.length === 0 ? (
        <div className="card empty">
          <span className="list-icon"><Icon name="bookings" size={22} /></span>
          <strong>{tab === 'upcoming' ? 'Asnjë orë e planifikuar' : 'Historiku është bosh'}</strong>
          <p>{tab === 'upcoming' ? 'Rezervo orën e radhës nga oraret e lira.' : 'Orët e kaluara do të shfaqen këtu.'}</p>
          {tab === 'upcoming' && <Link href="/oraret" className="btn btn-block">Shiko oraret</Link>}
        </div>
      ) : (
        <div className="card list">
          {list.map((b) => (
            <div key={b.id} className="card-pad">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="muted small">{formatDayLabel(b.starts_at)}</div>
                  <div className="tabular" style={{ fontSize: 18, fontWeight: 750 }}>
                    {formatTime(b.starts_at)} – {formatEndTime(b.starts_at, b.duration_min)}
                  </div>
                </div>
                <span className={`pill ${b.rating ? 'pill-konfirmuar' : `pill-${b.status}`}`}>{b.rating ? 'Përfunduar' : STATUS_LABELS[b.status]}</span>
              </div>
              <div className="slot-meta" style={{ marginTop: 8 }}><Icon name="user" size={14} />{b.instructor_name}</div>
              <div className="slot-meta"><Icon name="pin" size={14} />{b.meeting_point}</div>
              {b.rating && (
                <div className="report-box">
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <strong>Raporti i instruktorit</strong>
                    <span className="tabular">{b.rating}/5 · {b.report_minutes} min</span>
                  </div>
                  <div className="small muted" style={{ marginTop: 4 }}>{(b.skills || []).map((k) => SKILLS[k] || k).join(' · ')}</div>
                  {b.notes && <p style={{ marginTop: 6 }}>{b.notes}</p>}
                  {b.to_improve && <p className="small" style={{ marginTop: 6 }}><strong>Për t’u përmirësuar:</strong> {b.to_improve}</p>}
                </div>
              )}
              {tab === 'upcoming' && !offline && (
                <div className="row" style={{ marginTop: 10, justifyContent: 'flex-end' }}>
                  {confirmId === b.id ? (
                    <>
                      <span className="small muted grow">Ta anulosh këtë orë?</span>
                      <button className="btn btn-sm btn-secondary" onClick={() => setConfirmId(null)}>Jo</button>
                      <button className="btn btn-sm" style={{ background: 'var(--danger)' }} onClick={() => cancel(b.id)}>Po, anuloje</button>
                    </>
                  ) : (
                    <button className="btn btn-sm btn-ghost-danger" onClick={() => setConfirmId(b.id)}>Anulo</button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
