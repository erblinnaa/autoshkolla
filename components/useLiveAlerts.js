'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { diffAlerts, pendingCount, unassignedCount, setAppBadge, showNotification } from '@/lib/notify';
import { formatDayLabel, formatTime } from '@/lib/format';

// Java 10 + 11: njoftime "live" në çdo faqe, si në aplikacionet reale:
// banner nga lart për pak sekonda, pika e kuqe në navigim, njoftim i sistemit
// dhe numri mbi ikonën e aplikacionit të instaluar. Përdor polling-un e zakonshëm (5 s).
const POLL_MS = 5000;
const TOAST_MS = 4500;
const ROLES = ['kandidat', 'instruktor', 'admin'];

const read = (key) => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };

function describe(alert) {
  if (alert.kind === 'newCandidate') {
    return { title: 'Kandidat i ri u regjistrua', body: alert.user.primary_instructor_id ? alert.user.name : `${alert.user.name} · cakto instruktorin`, href: '/admin', tone: 'info' };
  }
  if (alert.kind === 'newInstructor') {
    return { title: 'Instruktor i ri', body: `${alert.user.name} iu bashkua autoshkollës`, href: '/admin', tone: 'ok' };
  }
  const b = alert.booking;
  const when = `${formatDayLabel(b.starts_at)} ${formatTime(b.starts_at)}`;
  switch (alert.kind) {
    case 'request':
      return { title: 'Kërkesë e re për orë', body: `${b.candidate_name} · ${when}`, href: '/instruktori', tone: 'info' };
    case 'cancelled':
      return { title: 'Ora u anulua', body: `${b.candidate_name} anuloi orën · ${when}`, href: '/instruktori', tone: 'warn' };
    case 'reportDue':
      return { title: 'Shkruaj raportin e orës', body: `${b.candidate_name} · ${when}`, href: `/instruktori/raport/${b.id}`, tone: 'info' };
    case 'konfirmuar':
      return { title: 'Ora u konfirmua ✓', body: `${when} me ${b.instructor_name}`, href: '/rezervimet', tone: 'ok' };
    case 'refuzuar':
      return { title: 'Ora nuk u pranua', body: `${when}. Zgjidh një orar tjetër.`, href: '/rezervimet', tone: 'warn' };
    case 'report':
      return { title: 'Raporti i orës është gati', body: `${when} me ${b.instructor_name}`, href: '/rezervimet', tone: 'ok' };
    case 'reminder':
    default:
      return {
        title: 'Ora fillon së shpejti',
        body: `${formatTime(b.starts_at)} · ${b.candidate_name || b.instructor_name} · ${b.meeting_point || ''}`.replace(/ · $/, ''),
        href: b.candidate_name ? '/instruktori' : '/rezervimet',
        tone: 'info',
      };
  }
}

export default function useLiveAlerts(user, pathname) {
  const role = ROLES.includes(user?.role) ? user.role : null;
  const [badges, setBadges] = useState({});
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const keys = role ? { known: `autoshkolla:alerts:${role}:${user.name}`, unseen: `autoshkolla:unseen:${user.name}` } : null;

  const show = useCallback((t) => {
    clearTimeout(timer.current);
    setToast({ ...t, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);
  const dismiss = useCallback(() => { clearTimeout(timer.current); setToast(null); }, []);

  const updateBadges = useCallback((list) => {
    if (role === 'admin') {
      const n = unassignedCount(list);
      setBadges({ '/admin': n });
      setAppBadge(n);
    } else if (role === 'instruktor') {
      const n = pendingCount(list);
      setBadges({ '/instruktori': n });
      setAppBadge(n);
    } else {
      const unseen = read(keys.unseen) || [];
      setBadges({ '/rezervimet': unseen.length });
      setAppBadge(unseen.length);
    }
  }, [role, keys?.unseen]);

  const load = useCallback(async () => {
    if (!role || document.hidden) return;
    try {
      const res = await fetch(role === 'admin' ? '/api/admin/alerts' : '/api/bookings', { cache: 'no-store' });
      if (!res.ok) return;
      const list = await res.json();
      const { alerts, known } = diffAlerts(role, read(keys.known), list);
      write(keys.known, known);
      if (role === 'kandidat' && alerts.length) {
        const unseen = new Set(read(keys.unseen) || []);
        alerts.filter((a) => a.kind !== 'reminder').forEach((a) => unseen.add(a.booking.id));
        write(keys.unseen, [...unseen]);
      }
      updateBadges(list);
      for (const a of alerts) {
        const t = describe(a);
        showNotification(t.title, t.body);
      }
      if (alerts.length) {
        const t = describe(alerts[alerts.length - 1]);
        show(alerts.length > 1 ? { ...t, title: `${alerts.length} njoftime të reja`, body: t.title } : t);
      }
    } catch {}
  }, [role, keys?.known, keys?.unseen, updateBadges, show]);

  // Kandidati: pika zhduket sapo hap Rezervimet
  useEffect(() => {
    if (role === 'kandidat' && pathname.startsWith('/rezervimet')) {
      write(keys.unseen, []);
      setBadges({ '/rezervimet': 0 });
      setAppBadge(0);
    }
  }, [role, pathname, keys?.unseen]);

  useEffect(() => {
    if (!role) return undefined;
    load();
    const t = setInterval(load, POLL_MS);
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVisible); clearTimeout(timer.current); };
  }, [role, load]);

  return { badges, toast, dismiss };
}
