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
    const res = await fetch('/api/instructor/lessons', { cache: 'no-store' }).catch(() => null);
    if (res?.ok) setLessons(await res.json());
    else if (lessons === null) setLessons([]);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, [load]);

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

  async function remove(id) {
    setConfirmDelete(null);
    if (await call(`/api/slots/${id}`, 'DELETE')) setMessage({ type: 'ok', text: 'Ora u fshi.' });
  }

  if (lessons === null) return <p className="muted">Duke u ngarkuar…</p>;
  const now = new Date();

  return (
    <>
      {message && <div className={`notice notice-${message.type}`}>{message.text}</div>}
      {lessons.length === 0 && <p className="muted">Nuk ke orë në 7 ditët e fundit ose në të ardhmen.</p>}
      <div className="card list">
        {lessons.map((l) => {
          const started = new Date(l.starts_at) <= now;
          const free = !l.booking_id;
          const canEdit = free && !started;
          const canComplete = l.booking_status === 'konfirmuar' && started && !l.has_report;
          const local = new Date(new Date(l.starts_at).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

          return (
            <div key={l.id} className="card-pad">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="muted small">{formatDayLabel(l.starts_at)}</div>
                  <div className="tabular" style={{ fontSize: 17, fontWeight: 700 }}>{formatTime(l.starts_at)} – {formatEndTime(l.starts_at, l.duration_min)}</div>
                </div>
                {l.has_report ? <span className="pill pill-konfirmuar">Përfunduar</span>
                  : l.booking_status ? <span className={`pill pill-${l.booking_status}`}>{l.booking_status === 'konfirmuar' ? 'Konfirmuar' : 'Në pritje'}</span>
                  : <span className="pill pill-taken">{started ? 'Pa kandidat' : 'E lirë'}</span>}
              </div>
              {l.candidate_name && <div className="slot-meta" style={{ marginTop: 6 }}><Icon name="user" size={14} />{l.candidate_name}</div>}
              <div className="slot-meta"><Icon name="pin" size={14} />{l.meeting_point}</div>

              {editing === l.id ? (
                <form onSubmit={(e) => save(e, l)} style={{ marginTop: 12 }}>
                  <div className="grid-2">
                    <input className="input" type="datetime-local" name="startsAt" defaultValue={local} required />
                    <select className="input" name="durationMin" defaultValue={l.duration_min}>
                      {[30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min</option>)}
                    </select>
                  </div>
                  <input className="input" name="meetingPoint" defaultValue={l.meeting_point} required minLength={3} maxLength={120} style={{ marginTop: 10 }} />
                  <div className="grid-2" style={{ marginTop: 10 }}>
                    <button type="button" className="btn btn-sm btn-secondary" onClick={() => setEditing(null)}>Anulo</button>
                    <button className="btn btn-sm">Ruaj</button>
                  </div>
                </form>
              ) : (
                <div className="row" style={{ marginTop: 10, justifyContent: 'flex-end', gap: 8 }}>
                  {canComplete && <Link href={`/instruktori/raport/${l.booking_id}`} className="btn btn-sm">Përfundo orën</Link>}
                  {canEdit && confirmDelete !== l.id && (
                    <>
                      <button className="btn btn-sm btn-ghost-danger" onClick={() => setConfirmDelete(l.id)}>Fshi</button>
                      <button className="btn btn-sm btn-secondary" onClick={() => setEditing(l.id)}>Ndrysho</button>
                    </>
                  )}
                  {confirmDelete === l.id && (
                    <>
                      <span className="small muted grow">Ta fshish këtë orë?</span>
                      <button className="btn btn-sm btn-secondary" onClick={() => setConfirmDelete(null)}>Jo</button>
                      <button className="btn btn-sm" style={{ background: 'var(--danger)' }} onClick={() => remove(l.id)}>Po, fshije</button>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
