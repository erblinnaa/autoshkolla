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

  const statusOf = (b) => {
    if (b.rating) return <span className="st st-ok"><i />Përfunduar</span>;
    if (b.status === 'konfirmuar') return <span className="st st-ok"><i />E konfirmuar</span>;
    if (b.status === 'ne_pritje') return <span className="st st-wait"><i />Në pritje</span>;
    if (b.status === 'refuzuar') return <span className="st st-bad">Refuzuar</span>;
    return <span className="st st-taken">{STATUS_LABELS[b.status]}</span>;
  };

  return (
    <div className="t-cols">
      <section className="t-main" aria-label="Rezervimet">
        <div className="tabs" role="group" aria-label="Rezervimet">
          <button aria-pressed={tab === 'upcoming'} onClick={() => setTab('upcoming')}>Të ardhshme ({upcoming.length})</button>
          <button aria-pressed={tab === 'history'} onClick={() => setTab('history')}>Historiku</button>
        </div>

        {offline && (
          <div className="notice notice-neutral">
            <Icon name="offline" size={18} />
            Je offline.{savedAt ? ` Të dhënat nga ${formatDateTime(savedAt)}.` : ''}
          </div>
        )}
        {error && <div className="notice notice-error">{error}</div>}

        {list.length === 0 ? (
          <div className="ora-empty">
            <div>
              <p>{tab === 'upcoming' ? 'Asnjë orë e planifikuar' : 'Historiku është bosh'}</p>
              <small>{tab === 'upcoming' ? 'Rezervo orën e radhës nga oraret e lira.' : 'Orët e kaluara do të shfaqen këtu.'}</small>
            </div>
            {tab === 'upcoming' && <Link href="/oraret" className="ora-btn ora-btn-line">Shiko oraret →</Link>}
          </div>
        ) : (
          <div className="rows">
            {list.map((b) => (
              <div key={b.id} className="bk">
                <div className="bk-line">
                  <div className="bk-when">
                    <span className="bk-day">{formatDayLabel(b.starts_at)}</span>
                    <span className="bk-time tabular">{formatTime(b.starts_at)}–{formatEndTime(b.starts_at, b.duration_min)}</span>
                  </div>
                  <div className="bk-meta">
                    <span><Icon name="user" size={14} />{b.instructor_name}</span>
                    <span><Icon name="pin" size={14} />{b.meeting_point}</span>
                  </div>
                  <div className="bk-status">{statusOf(b)}</div>
                  {tab === 'upcoming' && !offline && (
                    <div className="bk-act">
                      {confirmId === b.id ? (
                        <span className="ora-confirm">
                          <button className="ora-btn ora-btn-danger" onClick={() => cancel(b.id)}>Po, anuloje</button>
                          <button className="ora-btn ora-btn-quiet" onClick={() => setConfirmId(null)}>Jo</button>
                        </span>
                      ) : (
                        <button className="ora-btn ora-btn-quiet" onClick={() => setConfirmId(b.id)}>Anulo</button>
                      )}
                    </div>
                  )}
                </div>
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
              </div>
            ))}
          </div>
        )}
      </section>

      <aside className="t-side" aria-labelledby="bk-notif">
        <div className="t-head"><h2 id="bk-notif">Njoftimet</h2></div>
        <div style={{ marginTop: 12 }}><NotificationToggle showStatus /></div>
        {!(tab === 'upcoming' && list.length === 0) && <Link href="/oraret" className="ora-btn ora-btn-line" style={{ marginTop: 24 }}>Rezervo një orë tjetër →</Link>}
      </aside>
    </div>
  );
}
