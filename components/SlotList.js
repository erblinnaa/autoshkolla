'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { dayKey, formatDayLabel, formatEndTime, formatLongDate, formatTime } from '@/lib/format';

const POLL_MS = 5000;
const CACHE_KEY = 'autoshkolla:slots';
const DAY_SHORT = ['Die', 'Hën', 'Mar', 'Mër', 'Enj', 'Pre', 'Sht'];
const DAY_NAME = ['E diel', 'E hënë', 'E martë', 'E mërkurë', 'E enjte', 'E premte', 'E shtunë'];
const DAY_DEF = ['e diela', 'e hëna', 'e marta', 'e mërkura', 'e enjtja', 'e premtja', 'e shtuna'];
const DAY_ACC = ['të dielën', 'të hënën', 'të martën', 'të mërkurën', 'të enjten', 'të premten', 'të shtunën'];
const ACTIVE = ['ne_pritje', 'konfirmuar'];

const saveCache = (d) => { try { localStorage.setItem(CACHE_KEY, JSON.stringify(d)); } catch {} };
const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch { return null; } };

// Ditët si çelësa YYYY-MM-DD (sipas orës së Kosovës); aritmetika në UTC që të mos ketë zhvendosje
const keyToDate = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d, 12)); };
const addDays = (key, n) => dayKey(new Date(keyToDate(key).getTime() + n * 86400000));
const diffDays = (a, b) => Math.round((keyToDate(b) - keyToDate(a)) / 86400000);
const weekday = (key) => keyToDate(key).getUTCDay();

export default function SlotList({ initialSlots, initialBookings = null, canFavorite, role = null, nowIso, myInstructor = null }) {
  const isCandidate = role === 'kandidat';
  const [today] = useState(() => dayKey(nowIso));
  const [slots, setSlots] = useState(initialSlots);
  const [bookings, setBookings] = useState(initialBookings);
  const [online, setOnline] = useState(true);
  const [favOnly, setFavOnly] = useState(false);
  const [showAll, setShowAll] = useState(false); // false = vetëm instruktori kryesor (nëse ka)
  const [error, setError] = useState('');
  const [pending, setPending] = useState({});
  const [confirmId, setConfirmId] = useState(null);
  const [picked, setPicked] = useState(null);
  const [offset, setOffset] = useState(0); // java: 0 = 7 ditët nga sot
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  const barRef = useRef(null);

  const load = useCallback(async () => {
    if (document.hidden) return; // skeda në background: pa kërkesa
    try {
      const [sRes, bRes] = await Promise.all([
        fetch('/api/slots', { cache: 'no-store' }),
        isCandidate ? fetch('/api/bookings', { cache: 'no-store' }) : Promise.resolve(null),
      ]);
      if (!sRes.ok) throw new Error();
      const data = await sRes.json();
      setSlots((prev) => data.map((s) => {
        const old = prev.find((p) => p.instructor_id === s.instructor_id);
        return pendingRef.current[s.instructor_id] && old ? { ...s, is_favorite: old.is_favorite } : s;
      }));
      if (bRes?.ok) setBookings(await bRes.json());
      setOnline(true);
      saveCache(data);
    } catch {
      setOnline(false);
      const cached = readCache();
      if (cached) setSlots(cached);
    }
  }, [isCandidate]);

  // Java 10 – polling çdo 5 sekonda
  useEffect(() => {
    saveCache(initialSlots);
    const timer = setInterval(load, POLL_MS);
    const onVisible = () => { if (!document.hidden) load(); }; // rikthim te skeda: rifresko menjëherë
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [initialSlots, load]);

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

  // Orët e rezervuara nga kandidati shfaqen gjithmonë, edhe kur janë te një instruktor tjetër
  const bookedSlotIds = useMemo(() => new Set((bookings || []).filter((b) => ACTIVE.includes(b.status)).map((b) => b.slot_id)), [bookings]);
  const onlyMine = isCandidate && myInstructor && !showAll;
  const visible = useMemo(() => slots.filter((s) =>
    (!favOnly || s.is_favorite) &&
    (!onlyMine || s.instructor_id === myInstructor.id || bookedSlotIds.has(s.id))
  ), [slots, favOnly, onlyMine, myInstructor, bookedSlotIds]);
  const byDay = useMemo(() => {
    const map = new Map();
    for (const s of visible) {
      const k = dayKey(s.starts_at);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(s);
    }
    return map;
  }, [visible]);

  // Rezervimet aktive të kandidatit: sipas orës dhe sipas ID-së së orës
  const mine = useMemo(() => {
    const active = (bookings || []).filter((b) => ACTIVE.includes(b.status) && new Date(b.starts_at) > new Date(nowIso));
    return active.sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
  }, [bookings, nowIso]);
  const mineBySlot = useMemo(() => new Map(mine.map((b) => [b.slot_id, b])), [mine]);

  const days = Array.from({ length: 7 }, (_, i) => addDays(today, offset * 7 + i));
  const sortedKeys = [...byDay.keys()].sort();
  const defaultDay = byDay.has(today) ? today : sortedKeys[0] ?? today;
  const activeDay = picked ?? defaultDay;
  const items = byDay.get(activeDay) ?? [];
  // Dita më e afërt me orë (para ose pas ditës së zgjedhur; në baraspeshë, pas)
  const after = sortedKeys.find((k) => k > activeDay) ?? null;
  const before = [...sortedKeys].reverse().find((k) => k < activeDay) ?? null;
  const nearest = after && before ? (diffDays(activeDay, after) <= diffDays(before, activeDay) ? after : before) : after ?? before;
  const nearestIsBefore = nearest !== null && nearest < activeDay;
  const near = nearest ? Math.abs(diffDays(activeDay, nearest)) : 0;
  const nearDate = nearest ? formatLongDate(keyToDate(nearest)).split(', ')[1] : '';
  const hasLater = sortedKeys.some((k) => k > days[6]);

  function selectDay(key) {
    setPicked(key);
    setOffset(Math.max(0, Math.floor(diffDays(today, key) / 7)));
  }
  function moveWeek(delta) {
    const nextOffset = Math.max(0, offset + delta);
    const win = Array.from({ length: 7 }, (_, i) => addDays(today, nextOffset * 7 + i));
    setOffset(nextOffset);
    setPicked(win.find((k) => byDay.has(k)) ?? win[0]);
  }

  // Dita e zgjedhur duhet të shihet te shiriti në telefon
  useEffect(() => {
    barRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [activeDay, offset]);

  const dayDate = keyToDate(activeDay);
  const isToday = activeDay === today;
  const heading = formatLongDate(dayDate);

  const renderStatus = (slot, booking) => {
    if (booking) {
      return booking.status === 'konfirmuar'
        ? <span className="st st-ok"><i />E konfirmuar<span className="m-only"> · ora jote</span></span>
        : <span className="st st-wait"><i />Në pritje<span className="m-only"> të instruktorit</span></span>;
    }
    if (slot.is_taken) return <span className="st st-taken">E zënë</span>;
    return <span className="st st-free"><i />E lirë<span className="m-only"> · {slot.instructor_name}</span></span>;
  };

  const renderAction = (slot, booking) => {
    if (booking?.status === 'konfirmuar') return <span className="ora-note">Ora jote</span>;
    if (booking) {
      return confirmId === booking.id ? (
        <span className="ora-confirm">
          <button className="ora-btn ora-btn-danger" onClick={() => cancel(booking.id)}>Po, anulo</button>
          <button className="ora-btn ora-btn-quiet" onClick={() => setConfirmId(null)}>Jo</button>
        </span>
      ) : (
        <button className="ora-btn ora-btn-quiet" onClick={() => setConfirmId(booking.id)}>Anulo</button>
      );
    }
    if (slot.is_taken) return null;
    return <Link href={`/oraret/${slot.id}`} className="ora-btn ora-btn-main">{role && !isCandidate ? 'Shiko' : 'Rezervo'}</Link>;
  };

  return (
    <>
      <div className="ora-head">
        <div>
          <h1 className="title">Oraret</h1>
          <p className="subtitle">Zgjidh një orë vozitjeje dhe rezervoje.</p>
        </div>
        <span className={`live${online ? '' : ' off'}`}>{online ? 'Përditësohet automatikisht' : 'Pa lidhje'}</span>
      </div>

      {!online && (
        <div className="notice notice-neutral"><Icon name="offline" size={18} />Je offline. Po shfaqen oraret e fundit të ruajtura.</div>
      )}
      {error && <div className="notice notice-error">{error}</div>}

      {isCandidate && myInstructor && (
        <div className="notice notice-neutral" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <span><Icon name="user" size={16} /> {showAll ? 'Po shfaqen të gjithë instruktorët.' : <>Instruktori yt: <strong>{myInstructor.name}</strong></>}</span>
          <button className="ora-tool" aria-pressed={showAll} onClick={() => { setShowAll((v) => !v); setPicked(null); }}>
            {showAll ? `Vetëm ${myInstructor.name.split(' ')[0]}` : 'Shfaq të gjithë instruktorët'}
          </button>
        </div>
      )}

      <div className="daybar" ref={barRef} role="group" aria-label="Zgjidh ditën">
        {days.map((k) => {
          const list = byDay.get(k) ?? [];
          const has = list.length > 0;
          const free = list.some((x) => !x.is_taken);
          const sel = k === activeDay;
          const wd = weekday(k);
          return (
            <button key={k} className={`day${sel ? ' sel' : ''}`} aria-pressed={sel} onClick={() => setPicked(k)}>
              <span>{DAY_SHORT[wd]}</span>
              <strong>{Number(k.slice(8))}</strong>
              <em className="day-sub">
                {free && <i className="day-dot" role="img" aria-label="ka orë të lira" />}
              </em>
            </button>
          );
        })}
      </div>

      <div className="ora-cols">
        <section className="ora-main" aria-labelledby="ora-day">
          <div className="ora-day-head">
            <h2 id="ora-day">{heading}</h2>
            <span className="ora-tools">
              {offset > 0 && <button className="ora-tool" onClick={() => moveWeek(-1)}>← Java para</button>}
              {hasLater && <button className="ora-tool" onClick={() => moveWeek(1)}>Java tjetër →</button>}
              {canFavorite && (items.length > 0 || favOnly) && (
                <button className="ora-tool" aria-pressed={favOnly} onClick={() => setFavOnly((v) => !v)}>
                  <Icon name="star" size={14} filled={favOnly} /> Të preferuarit
                </button>
              )}
            </span>
          </div>

          {items.length > 0 ? (
            <div className="ora-list">
              {items.map((s) => {
                const booking = mineBySlot.get(s.id);
                const faded = s.is_taken && !booking;
                return (
                  <div key={s.id} className={`ora-row${faded ? ' faded' : ''}`}>
                    <span className="ora-time">{formatTime(s.starts_at)}–{formatEndTime(s.starts_at, s.duration_min)}</span>
                    <span className="ora-who">{s.instructor_name}</span>
                    <span className="ora-status">{renderStatus(s, booking)}</span>
                    <span className="ora-act">{renderAction(s, booking)}</span>
                    {canFavorite && (
                      <button
                        className={`icon-btn ora-star${s.is_favorite ? ' starred' : ''}`}
                        aria-label={s.is_favorite ? `Hiqe ${s.instructor_name} nga të preferuarit` : `Shto ${s.instructor_name} te të preferuarit`}
                        aria-pressed={s.is_favorite}
                        disabled={!!pending[s.instructor_id]}
                        onClick={() => toggleFavorite(s.instructor_id, s.is_favorite)}
                      >
                        <Icon name="star" size={18} filled={s.is_favorite} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="ora-empty">
              <div>
                <p>
                  <span className="e-long">{isToday ? `Sot, ${heading.split(', ')[1]}` : heading}</span>
                  <span className="e-short">{isToday ? 'Sot' : DAY_NAME[weekday(activeDay)]}</span>: nuk ka orare
                </p>
                <small>{favOnly ? 'Asnjë nga instruktorët e preferuar nuk ka orë këtë ditë.' : 'Nuk ka orë vozitjeje të planifikuara për këtë ditë.'}</small>
              </div>
              {nearest && (
                <button className="ora-btn ora-btn-line" onClick={() => selectDay(nearest)}>
                  {nearestIsBefore
                    ? <>Dita më e afërt me orë: {near <= 6 ? DAY_DEF[weekday(nearest)] : nearDate} →</>
                    : <>Shiko {near <= 6 ? DAY_ACC[weekday(nearest)] : nearDate} →</>}
                </button>
              )}
            </div>
          )}
        </section>

        <aside className="ora-side" aria-labelledby="ora-mine">
          <h2 id="ora-mine">Rezervimet e tua</h2>
          {isCandidate ? (
            mine.length > 0 ? (
              <>
                <ul className="mine-list">
                  {mine.map((b) => (
                    <li key={b.id}>
                      <p>{formatDayLabel(b.starts_at, keyToDate(today))} · {formatTime(b.starts_at)}</p>
                      <span className={b.status === 'konfirmuar' ? 'mine-ok' : 'mine-wait'}>{b.status === 'konfirmuar' ? 'E konfirmuar' : 'Në pritje të instruktorit'}</span>
                    </li>
                  ))}
                </ul>
                <p className="ora-foot">Merr njoftim sapo instruktori ta konfirmojë orën.</p>
              </>
            ) : (
              <p className="ora-foot" style={{ marginTop: 14 }}>Nuk ke rezervime aktive. Zgjidh një orë të lirë dhe rezervoje.</p>
            )
          ) : role ? (
            <p className="ora-foot" style={{ marginTop: 14 }}>Rezervimet bëhen nga kandidatët.</p>
          ) : (
            <p className="ora-foot" style={{ marginTop: 14 }}><Link className="link" href="/hyr?callbackUrl=/oraret">Hyr</Link> për të rezervuar dhe për të parë rezervimet e tua.</p>
          )}
          {isCandidate && <Link href="/rezervimet" className="ora-allbk">Rezervimet dhe historiku →</Link>}
        </aside>
      </div>
    </>
  );
}
