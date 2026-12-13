'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import MyLessons from '@/components/MyLessons';
import NotificationToggle from '@/components/NotificationToggle';
import { formatDayLabel, formatEndTime, formatTime } from '@/lib/format';
import { STATUS_LABELS } from '@/lib/validation';

const POLL_MS = 5000;

export default function InstructorPanel({ myCandidates = [] }) {
  const [bookings, setBookings] = useState([]);
  const [tab, setTab] = useState('requests');
  const [message, setMessage] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [coords, setCoords] = useState({ lat: '', lng: '' });
  const [locating, setLocating] = useState(false);
  const meetingRef = useRef(null);
  const lastRef = useRef(null);

  const load = useCallback(async () => {
    if (document.hidden) return; // skeda në background: pa kërkesa
    try {
      const res = await fetch('/api/bookings', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      // Njoftimet (banner, pika e kuqe, njoftimi i sistemit) i jep useLiveAlerts në çdo faqe
      lastRef.current = data;
      setBookings(data);
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, POLL_MS);
    const onVisible = () => { if (!document.hidden) load(); }; // rikthim te skeda: rifresko menjëherë
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVisible); };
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
    if (!navigator.geolocation) return setMessage({ type: 'error', text: 'Pajisja nuk e mbështet lokacionin.' });
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setCoords({ lat: p.coords.latitude.toFixed(5), lng: p.coords.longitude.toFixed(5) });
        // Koordinatat nuk kthehen në adresë (pa shërbim të jashtëm); nëse fusha është bosh, plotësohet me tekst të qartë
        if (meetingRef.current && !meetingRef.current.value.trim()) meetingRef.current.value = 'Vendndodhja ime (në hartë)';
        setLocating(false);
      },
      () => { setMessage({ type: 'error', text: 'Lokacioni nuk u lejua ose nuk u gjet.' }); setLocating(false); },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  const pending = bookings.filter((b) => b.status === 'ne_pritje' && new Date(b.starts_at) > new Date());
  const others = bookings.filter((b) => !pending.includes(b));

  const histStatus = (b) => (b.has_report
    ? <span className="st st-ok"><i />Përfunduar</span>
    : b.status === 'konfirmuar' ? <span className="st st-ok"><i />E konfirmuar</span>
    : b.status === 'refuzuar' ? <span className="st st-bad">Refuzuar</span>
    : <span className="st st-taken">{STATUS_LABELS[b.status]}</span>);

  return (
    <div className="t-cols">
      <section className="t-main" aria-label="Paneli">
        <div className="tabs" role="group" aria-label="Seksionet">
          <button aria-pressed={tab === 'requests'} onClick={() => setTab('requests')}>Kërkesat ({pending.length})</button>
          <button aria-pressed={tab === 'lessons'} onClick={() => setTab('lessons')}>Orët e mia</button>
          <button aria-pressed={tab === 'new'} onClick={() => setTab('new')}>Orë e re</button>
          <button aria-pressed={tab === 'history'} onClick={() => setTab('history')}>Historiku</button>
          <button aria-pressed={tab === 'candidates'} onClick={() => setTab('candidates')}>Kandidatët ({myCandidates.length})</button>
        </div>

        {message && <div className={`notice notice-${message.type}`} style={{ marginTop: 16 }}>{message.text}</div>}

        {tab === 'requests' && (pending.length === 0 ? (
          <div className="ora-empty">
            <div>
              <p>Asnjë kërkesë e re</p>
              <small>Kërkesat e reja shfaqen këtu automatikisht.</small>
            </div>
          </div>
        ) : (
          <div className="rows">
            {pending.map((b) => (
              <div key={b.id} className="bk">
                <div className="bk-line bk-two">
                  <div className="bk-when">
                    <span className="bk-day">{formatDayLabel(b.starts_at)}</span>
                    <span className="bk-time tabular">{formatTime(b.starts_at)}–{formatEndTime(b.starts_at, b.duration_min)}</span>
                  </div>
                  <div className="bk-meta">
                    <span><Icon name="user" size={14} />{b.candidate_name}</span>
                    <span><Icon name="pin" size={14} />{b.meeting_point}</span>
                  </div>
                  <div className="bk-status"><span className="st st-wait"><i />Në pritje</span></div>
                  <div className="bk-act">
                    <button className="ora-btn ora-btn-quiet" disabled={busyId === b.id} onClick={() => respond(b.id, 'refuzo')}>Refuzo</button>
                    <button className="ora-btn ora-btn-main" disabled={busyId === b.id} onClick={() => respond(b.id, 'konfirmo')}>Konfirmo</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}

        {tab === 'lessons' && <MyLessons />}

        {tab === 'new' && (
          <form className="pform" onSubmit={createSlot}>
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
              <input ref={meetingRef} className="input" name="meetingPoint" placeholder="p.sh. Fushë Kosovë, para Komunës" required minLength={3} maxLength={120} />
            </label>
            <div className="field row" style={{ justifyContent: 'space-between' }}>
              <span className="small" style={{ color: coords.lat ? 'var(--ok)' : 'var(--muted)', fontWeight: coords.lat ? 600 : 400 }}>
                {coords.lat ? '✓ Lokacioni u ruajt. Kandidati e sheh në hartë.' : 'Lokacioni në hartë (opsional)'}
              </span>
              {coords.lat ? (
                <button type="button" className="link small" style={{ background: 'none', border: 0, cursor: 'pointer' }} onClick={() => setCoords({ lat: '', lng: '' })}>
                  Hiq
                </button>
              ) : (
                <button type="button" className="link small" style={{ background: 'none', border: 0, cursor: 'pointer' }} onClick={useMyLocation} disabled={locating}>
                  <Icon name="pin" size={14} /> {locating ? 'Duke kërkuar…' : 'Përdor lokacionin tim'}
                </button>
              )}
            </div>
            <button className="btn btn-block" style={{ marginTop: 18 }} disabled={saving}>
              <Icon name="plus" size={18} /> {saving ? 'Duke ruajtur…' : 'Publiko orën'}
            </button>
          </form>
        )}

        {tab === 'history' && (others.length === 0 ? (
          <div className="ora-empty"><div><p>Ende nuk ka histori</p><small>Orët e kaluara dhe kërkesat e përfunduara shfaqen këtu.</small></div></div>
        ) : (
          <div className="rows">
            {others.map((b) => (
              <div key={b.id} className="bk">
                <div className="bk-line">
                  <div className="bk-when">
                    <span className="bk-day">{formatDayLabel(b.starts_at)}</span>
                    <span className="bk-time tabular">{formatTime(b.starts_at)}–{formatEndTime(b.starts_at, b.duration_min)}</span>
                  </div>
                  <div className="bk-meta"><span><Icon name="user" size={14} />{b.candidate_name}</span></div>
                  <div className="bk-status">{histStatus(b)}</div>
                </div>
              </div>
            ))}
          </div>
        ))}
        {tab === 'candidates' && (myCandidates.length === 0 ? (
          <div className="ora-empty"><div><p>Ende nuk ke kandidatë</p><small>Kandidatët që të zgjedhin si instruktor kryesor (ose që t’i cakton autoshkolla) shfaqen këtu.</small></div></div>
        ) : (
          <div className="rows">
            {myCandidates.map((c) => (
              <div key={c.id} className="bk">
                <div className="bk-line">
                  <div className="bk-when">
                    <span className="bk-day" style={{ fontWeight: 650, color: 'var(--ink)' }}>{c.name}</span>
                    <span className="small muted tabular">{c.done}/{c.required_lessons} orë të kryera</span>
                  </div>
                  <div className="bk-meta" style={{ flex: 1, minWidth: 120 }}>
                    <div className="progress" style={{ margin: 0, width: '100%' }}>
                      <div style={{ width: `${Math.min(100, (c.done / c.required_lessons) * 100)}%` }} />
                    </div>
                  </div>
                  <div className="bk-status small muted">
                    {c.next_at ? <>Ora e radhës: {formatDayLabel(c.next_at)} {formatTime(c.next_at)}</> : 'Pa orë të planifikuar'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}
      </section>

      <aside className="t-side" aria-labelledby="ip-notif">
        <div className="t-head"><h2 id="ip-notif">Njoftimet</h2></div>
        <div style={{ marginTop: 12 }}><NotificationToggle showStatus text="Merr njoftim kur një kandidat kërkon orë te ti." /></div>
      </aside>
    </div>
  );
}
