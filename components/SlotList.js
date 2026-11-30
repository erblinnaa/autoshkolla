'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { dayKey, formatDayLabel, formatTime } from '@/lib/format';

const POLL_MS = 5000;
const CACHE_KEY = 'autoshkolla:slots';

const saveCache = (d) => { try { localStorage.setItem(CACHE_KEY, JSON.stringify(d)); } catch {} };
const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch { return null; } };

export default function SlotList({ initialSlots, canFavorite }) {
  const [slots, setSlots] = useState(initialSlots);
  const [online, setOnline] = useState(true);
  const [filter, setFilter] = useState('all'); // all | free | fav
  const [error, setError] = useState('');
  const [pending, setPending] = useState({});
  const pendingRef = useRef(pending);
  pendingRef.current = pending;

  // Java 10 – polling çdo 5 sekonda
  useEffect(() => {
    saveCache(initialSlots);
    let stopped = false;
    async function load() {
      try {
        const res = await fetch('/api/slots', { cache: 'no-store' });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (stopped) return;
        setSlots((prev) => data.map((s) => {
          const old = prev.find((p) => p.instructor_id === s.instructor_id);
          return pendingRef.current[s.instructor_id] && old ? { ...s, is_favorite: old.is_favorite } : s;
        }));
        setOnline(true);
        saveCache(data);
      } catch {
        if (stopped) return;
        setOnline(false);
        const cached = readCache();
        if (cached) setSlots(cached);
      }
    }
    const timer = setInterval(load, POLL_MS);
    return () => { stopped = true; clearInterval(timer); };
  }, [initialSlots]);

  // Java 9 – UI optimiste me rollback
  async function toggleFavorite(instructorId, current) {
    setError('');
    const apply = (value) => setSlots((prev) => prev.map((s) => (s.instructor_id === instructorId ? { ...s, is_favorite: value } : s)));
    apply(!current);
    setPending((p) => ({ ...p, [instructorId]: true }));
    try {
      const res = await fetch('/api/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instructorId, favorite: !current }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Ndryshimi nuk u ruajt.');
    } catch (err) {
      apply(current);
      setError(err.message);
    } finally {
      setPending((p) => { const c = { ...p }; delete c[instructorId]; return c; });
    }
  }

  const groups = useMemo(() => {
    const visible = slots.filter((s) => (filter === 'free' ? !s.is_taken : filter === 'fav' ? s.is_favorite : true));
    const map = new Map();
    for (const s of visible) {
      const key = dayKey(s.starts_at);
      if (!map.has(key)) map.set(key, { label: formatDayLabel(s.starts_at), items: [] });
      map.get(key).items.push(s);
    }
    return [...map.values()];
  }, [slots, filter]);

  const filters = [['all', 'Të gjitha'], ['free', 'Të lira'], ...(canFavorite ? [['fav', 'Të preferuarit']] : [])];

  return (
    <>
      <div className="segmented" role="group" aria-label="Filtro oraret">
        {filters.map(([value, label]) => (
          <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>
        ))}
      </div>

      {!online && (
        <div className="notice notice-neutral"><Icon name="offline" size={18} />Je offline. Po shfaqen oraret e fundit të ruajtura.</div>
      )}
      {error && <div className="notice notice-error">{error}</div>}

      {groups.length === 0 && (
        <div className="card empty">
          <span className="list-icon"><Icon name="calendar" size={22} /></span>
          <strong>Nuk ka orare</strong>
          <p>{filter === 'fav' ? 'Shëno me yll instruktorët që të pëlqejnë.' : 'Provo përsëri më vonë.'}</p>
        </div>
      )}

      {groups.map((g) => (
        <section key={g.label}>
          <h2 className="section-title">
            {g.label}
            <small>{g.items.length} {g.items.length === 1 ? 'orë' : 'orë'}</small>
          </h2>
          <div className="card list">
            {g.items.map((s) => (
              <div key={s.id} className={`slot${s.is_taken ? ' is-taken' : ''}`}>
                <Link href={`/oraret/${s.id}`} className="row grow" style={{ gap: 14 }}>
                  <div className="slot-time tabular">
                    <strong>{formatTime(s.starts_at)}</strong>
                    <span>{s.duration_min} min</span>
                  </div>
                  <div className="grow">
                    <div className="slot-name truncate">{s.instructor_name}</div>
                    <div className="slot-meta truncate"><Icon name="pin" size={14} />{s.meeting_point}</div>
                  </div>
                  <span className={`pill ${s.is_taken ? 'pill-taken' : 'pill-free'}`}>{s.is_taken ? 'E zënë' : 'E lirë'}</span>
                </Link>
                {canFavorite && (
                  <button
                    className={`icon-btn${s.is_favorite ? ' starred' : ''}`}
                    aria-label={s.is_favorite ? 'Hiqe nga të preferuarit' : 'Shto te të preferuarit'}
                    aria-pressed={s.is_favorite}
                    disabled={!!pending[s.instructor_id]}
                    onClick={() => toggleFavorite(s.instructor_id, s.is_favorite)}
                  >
                    <Icon name="star" size={19} filled={s.is_favorite} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}

      <p className={`live${online ? '' : ' off'}`} style={{ marginTop: 16, justifyContent: 'center', width: '100%' }}>
        {online ? 'Përditësohet automatikisht' : 'Pa lidhje'}
      </p>
    </>
  );
}
