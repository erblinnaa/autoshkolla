'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import MyLessons from '@/components/MyLessons';
import NotificationToggle from '@/components/NotificationToggle';
import { showNotification, findNewRequests } from '@/lib/notify';
import { formatDayLabel, formatEndTime, formatTime } from '@/lib/format';
import { STATUS_LABELS } from '@/lib/validation';

const POLL_MS = 5000;

export default function InstructorPanel() {
  const [bookings, setBookings] = useState([]);
  const [tab, setTab] = useState('requests');
  const [message, setMessage] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [coords, setCoords] = useState({ lat: '', lng: '' });
  const lastRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/bookings', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      for (const b of findNewRequests(lastRef.current, data)) {
        showNotification('Kërkesë e re për orë', `${b.candidate_name} · ${formatDayLabel(b.starts_at)} ${formatTime(b.starts_at)}`);
      }
      lastRef.current = data;
      setBookings(data);
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  async function respond(id, action) {
    setBusyId(id);
    setMessage(null);
    try {
      const res = await fetch(`/api/bookings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Veprimi dështoi.');
      await load();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setBusyId(null);
    }
  }

  async function createSlot(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/slots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startsAt: f.get('startsAt') ? new Date(f.get('startsAt')).toISOString() : '',
          durationMin: Number(f.get('durationMin')),
          category: f.get('category'),
          meetingPoint: f.get('meetingPoint'),
          lat: coords.lat,
          lng: coords.lng,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Ora nuk u krijua.');
      setMessage({ type: 'ok', text: 'Ora u publikua dhe tani duket te Oraret.' });
      form.reset();
      setCoords({ lat: '', lng: '' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  function useMyLocation() {
    navigator.geolocation?.getCurrentPosition(
      (p) => setCoords({ lat: p.coords.latitude.toFixed(5), lng: p.coords.longitude.toFixed(5) }),
      () => setMessage({ type: 'error', text: 'Lokacioni nuk u lejua ose nuk u gjet.' }),
    );
  }

  const pending = bookings.filter((b) => b.status === 'ne_pritje' && new Date(b.starts_at) > new Date());
  const others = bookings.filter((b) => !pending.includes(b));

  return (
    <>
      <NotificationToggle text="Merr njoftim kur një kandidat kërkon orë te ti." />
      <div className="segmented" role="group">
        <button aria-pressed={tab === 'requests'} onClick={() => setTab('requests')}>Kërkesat ({pending.length})</button>
        <button aria-pressed={tab === 'lessons'} onClick={() => setTab('lessons')}>Orët e mia</button>
        <button aria-pressed={tab === 'new'} onClick={() => setTab('new')}>Orë e re</button>
        <button aria-pressed={tab === 'history'} onClick={() => setTab('history')}>Historiku</button>
      </div>

      {message && <div className={`notice notice-${message.type}`}>{message.text}</div>}

      {tab === 'requests' && (pending.length === 0 ? (
        <div className="card empty">
          <span className="list-icon"><Icon name="check" size={22} /></span>
          <strong>Asnjë kërkesë e re</strong>
          <p>Kërkesat e reja shfaqen këtu automatikisht.</p>
        </div>
      ) : (
        <div className="card list">
          {pending.map((b) => (
            <div key={b.id} className="card-pad">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <div className="muted small">{formatDayLabel(b.starts_at)}</div>
                  <div className="tabular" style={{ fontSize: 18, fontWeight: 750 }}>
                    {formatTime(b.starts_at)} – {formatEndTime(b.starts_at, b.duration_min)}
                  </div>
                </div>
                <span className="pill pill-ne_pritje">Në pritje</span>
              </div>
              <div className="slot-meta" style={{ marginTop: 8 }}><Icon name="user" size={14} />{b.candidate_name}</div>
              <div className="slot-meta"><Icon name="pin" size={14} />{b.meeting_point}</div>
              <div className="grid-2" style={{ marginTop: 12 }}>
                <button className="btn btn-sm btn-secondary" disabled={busyId === b.id} onClick={() => respond(b.id, 'refuzo')}>Refuzo</button>
                <button className="btn btn-sm btn-ok" disabled={busyId === b.id} onClick={() => respond(b.id, 'konfirmo')}>Konfirmo</button>
              </div>
            </div>
          ))}
        </div>
      ))}

      {tab === 'lessons' && <MyLessons />}

      {tab === 'new' && (
        <form className="card card-pad" onSubmit={createSlot}>
          <label className="field">
            <span className="field-label">Data dhe ora</span>
            <input className="input" name="startsAt" type="datetime-local" required />
          </label>
          <div className="grid-2 field">
            <label>
              <span className="field-label">Kohëzgjatja</span>
              <select className="input" name="durationMin" defaultValue="45">
                {[30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min</option>)}
              </select>
            </label>
            <label>
              <span className="field-label">Kategoria</span>
              <select className="input" name="category" defaultValue="B">
                {['A', 'B', 'C', 'D'].map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
          </div>
          <label className="field">
            <span className="field-label">Pika e takimit</span>
            <input className="input" name="meetingPoint" placeholder="p.sh. Fushë Kosovë, para Komunës" required minLength={3} maxLength={120} />
          </label>
          <div className="field row" style={{ justifyContent: 'space-between' }}>
            <span className="small muted">
              {coords.lat ? `Lokacioni: ${coords.lat}, ${coords.lng}` : 'Lokacioni (opsional)'}
            </span>
            <button type="button" className="link small" style={{ background: 'none', border: 0, cursor: 'pointer' }} onClick={useMyLocation}>
              <Icon name="pin" size={14} /> Përdor lokacionin tim
            </button>
          </div>
          <button className="btn btn-block" style={{ marginTop: 18 }} disabled={saving}>
            <Icon name="plus" size={18} /> {saving ? 'Duke ruajtur…' : 'Publiko orën'}
          </button>
        </form>
      )}

      {tab === 'history' && (others.length === 0 ? (
        <p className="muted">Ende nuk ka histori.</p>
      ) : (
        <div className="card list">
          {others.map((b) => (
            <div key={b.id} className="slot">
              <div className="slot-time tabular">
                <strong>{formatTime(b.starts_at)}</strong>
                <span>{formatDayLabel(b.starts_at)}</span>
              </div>
              <div className="grow slot-name truncate">{b.candidate_name}</div>
              <span className={`pill ${b.has_report ? 'pill-konfirmuar' : `pill-${b.status}`}`} style={{ marginRight: 8 }}>{b.has_report ? 'Përfunduar' : STATUS_LABELS[b.status]}</span>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
