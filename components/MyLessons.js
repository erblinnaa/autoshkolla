'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { formatDayLabel, formatEndTime, formatTime } from '@/lib/format';

// Orët e instruktorit: ndrysho/fshi (Java 5) dhe përfundo me raport
export default function MyLessons() {
  const [lessons, setLessons] = useState(null);
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [message, setMessage] = useState(null);

  const load = useCallback(async () => {
    if (document.hidden) return; // skeda në background: pa kërkesa
    const res = await fetch('/api/instructor/lessons', { cache: 'no-store' }).catch(() => null);
    if (res?.ok) setLessons(await res.json());
    else if (lessons === null) setLessons([]);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    const onVisible = () => { if (!document.hidden) load(); }; // rikthim te skeda: rifresko menjëherë
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVisible); };
  }, [load]);

  async function call(url, method, body) {
    setMessage(null);
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }).catch(() => null);
    if (!res?.ok) {
      setMessage({ type: 'error', text: (await res?.json().catch(() => null))?.error || 'Veprimi dështoi.' });
      return false;
    }
    await load();
    return true;
  }

  async function save(e, lesson) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const ok = await call(`/api/slots/${lesson.id}`, 'PATCH', {
      startsAt: new Date(f.get('startsAt')).toISOString(),
      durationMin: Number(f.get('durationMin')),
      category: lesson.category,
      meetingPoint: f.get('meetingPoint'),
      lat: lesson.lat ?? '', lng: lesson.lng ?? '',
    });
    if (ok) { setEditing(null); setMessage({ type: 'ok', text: 'Ora u përditësua.' }); }
  }

  // Të njëjtat thirrje si te "Kërkesat" (PATCH /api/bookings/:id)
  async function respond(bookingId, action) {
    if (await call(`/api/bookings/${bookingId}`, 'PATCH', { action })) {
      setMessage({ type: 'ok', text: action === 'konfirmo' ? 'Ora u konfirmua.' : 'Kërkesa u refuzua.' });
    }
  }

  async function remove(id) {
    setConfirmDelete(null);
    if (await call(`/api/slots/${id}`, 'DELETE')) setMessage({ type: 'ok', text: 'Ora u fshi.' });
  }

  if (lessons === null) return <p className="muted" style={{ marginTop: 16 }}>Duke u ngarkuar…</p>;
  const now = new Date();

  return (
    <>
      {message && <div className={`notice notice-${message.type}`} style={{ marginTop: 16 }}>{message.text}</div>}
      {lessons.length === 0 && (
        <div className="ora-empty"><div><p>Asnjë orë</p><small>Nuk ke orë në 7 ditët e fundit ose në të ardhmen.</small></div></div>
      )}
      <div className="rows">
        {[...lessons].sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at)).map((l) => {
          const started = new Date(l.starts_at) <= now;
          const free = !l.booking_id;
          const canEdit = free && !started;
          const canRespond = l.booking_status === 'ne_pritje' && !started;
          const canComplete = l.booking_status === 'konfirmuar' && started && !l.has_report;
          const local = new Date(new Date(l.starts_at).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
          const status = l.has_report ? <span className="st st-ok"><i />Përfunduar</span>
            : l.booking_status === 'konfirmuar' ? <span className="st st-ok"><i />E konfirmuar</span>
            : l.booking_status ? <span className="st st-wait"><i />Në pritje</span>
            : started ? <span className="st st-taken">Pa kandidat</span> : <span className="st st-free"><i />E lirë</span>;

          return (
            <div key={l.id} className="bk">
              <div className="bk-line bk-two">
                <div className="bk-when">
                  <span className="bk-day">{formatDayLabel(l.starts_at)}</span>
                  <span className="bk-time tabular">{formatTime(l.starts_at)}–{formatEndTime(l.starts_at, l.duration_min)}</span>
                </div>
                <div className="bk-meta">
                  {l.candidate_name && <span><Icon name="user" size={14} />{l.candidate_name}</span>}
                  <span><Icon name="pin" size={14} />{l.meeting_point}</span>
                </div>
                <div className="bk-status">{status}</div>
                <div className="bk-act">
                  {editing !== l.id && canComplete && <Link href={`/instruktori/raport/${l.booking_id}`} className="ora-btn ora-btn-main">Përfundo orën</Link>}
                  {editing !== l.id && canRespond && (
                    <>
                      <button className="ora-btn ora-btn-quiet" onClick={() => respond(l.booking_id, 'refuzo')}>Refuzo</button>
                      <button className="ora-btn ora-btn-main" onClick={() => respond(l.booking_id, 'konfirmo')}>Konfirmo</button>
                    </>
                  )}
                  {editing !== l.id && canEdit && confirmDelete !== l.id && (
                    <>
                      <button className="ora-btn ora-btn-quiet" onClick={() => setEditing(l.id)}>Ndrysho</button>
                      <button className="ora-btn ora-btn-quiet ora-btn-del" onClick={() => setConfirmDelete(l.id)}>Fshi</button>
                    </>
                  )}
                  {confirmDelete === l.id && (
                    <>
                      <span className="small muted">Ta fshish këtë orë?</span>
                      <button className="ora-btn ora-btn-quiet" onClick={() => setConfirmDelete(null)}>Jo</button>
                      <button className="ora-btn ora-btn-danger" onClick={() => remove(l.id)}>Po, fshije</button>
                    </>
                  )}
                </div>
              </div>
              {editing === l.id && (
                <form className="bk-edit" onSubmit={(e) => save(e, l)}>
                  <div className="grid-2">
                    <input className="input" type="datetime-local" name="startsAt" defaultValue={local} required />
                    <select className="input" name="durationMin" defaultValue={l.duration_min}>
                      {[30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min</option>)}
                    </select>
                  </div>
                  <input className="input" name="meetingPoint" defaultValue={l.meeting_point} required minLength={3} maxLength={120} style={{ marginTop: 10 }} />
                  <div className="bk-edit-act">
                    <button type="button" className="ora-btn ora-btn-quiet" onClick={() => setEditing(null)}>Anulo</button>
                    <button className="ora-btn ora-btn-main">Ruaj</button>
                  </div>
                </form>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
