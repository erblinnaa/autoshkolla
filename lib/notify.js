'use client';

// Java 11: njoftime në telefon kur ndryshon statusi.
// Përdor service worker-in nëse ekziston (punon më mirë në Android), përndryshe Notification.
export async function showNotification(title, body) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, { body, icon: '/icon.svg', badge: '/icon.svg' });
    } else {
      new Notification(title, { body, icon: '/icon.svg' });
    }
  } catch (err) {
    console.error('Njoftimi dështoi:', err);
  }
}

/**
 * Krahason listën e vjetër me të renë dhe kthen ndryshimet e statusit.
 * E ndarë veçmas që të testohet.
 */
/** Kërkesat e reja (në pritje) që nuk ishin në listën e mëparshme – për instruktorin. */
export function findNewRequests(oldList, newList) {
  if (!oldList) return []; // ngarkimi i parë nuk njofton
  const seen = new Set(oldList.map((b) => b.id));
  return (newList || []).filter((b) => b.status === 'ne_pritje' && !seen.has(b.id));
}

export function findStatusChanges(oldList, newList) {
  const oldById = new Map((oldList || []).map((b) => [b.id, b.status]));
  return (newList || [])
    .filter((b) => oldById.has(b.id) && oldById.get(b.id) !== b.status)
    .map((b) => ({ id: b.id, from: oldById.get(b.id), to: b.status, booking: b }));
}
/**
 * Njoftimet brenda aplikacionit (banner + pika e kuqe), të përbashkëta për të gjitha faqet.
 * `known` = gjendja e fundit për të cilën përdoruesi është njoftuar ({ id: 'status|raport|kujtesë|raport-i-pritur' }),
 * ruhet në localStorage, kështu që çdo njoftim del vetëm një herë, edhe pas rifreskimit,
 * edhe nëse ndryshimi ndodhi kur përdoruesi ishte larg. Herën e parë (known === null) vetëm ruhet gjendja.
 *
 * Njoftimet:
 *  - instruktori: kërkesë e re · kandidati anuloi · ora fillon për ≤ 60 min · ora mbaroi, shkruaj raportin
 *  - kandidati:   ora u konfirmua · ora nuk u pranua · raporti i orës është gati · ora fillon për ≤ 60 min
 *  - admini:      kandidat i ri u regjistrua · instruktor i ri (pranoi ftesën ose u bë instruktor)
 */
export const REMINDER_MS = 60 * 60 * 1000;

const hasReport = (b) => Boolean(b.has_report ?? (b.rating != null));
const startMs = (b) => new Date(b.starts_at).getTime();
const endMs = (b) => startMs(b) + (Number(b.duration_min) || 0) * 60 * 1000;
const startsSoon = (b, now) => b.status === 'konfirmuar' && startMs(b) > now && startMs(b) - now <= REMINDER_MS;
const reportDue = (b, now) => b.status === 'konfirmuar' && b.has_report === false && endMs(b) <= now;

function parse(value) {
  if (value === undefined) return undefined;
  const [s, r, m, d] = String(value).split('|');
  return { s, r: r === '1', m: m === '1', d: d === '1' };
}
const encode = (st) => [st.s, st.r ? 1 : 0, st.m ? 1 : 0, st.d ? 1 : 0].join('|');

export function diffAlerts(role, known, list, now = Date.now()) {
  const next = {};
  const alerts = [];
  if (role === 'admin') {
    // Lista këtu është përdoruesit (jo rezervimet): { id: rol }
    for (const u of list || []) {
      next[u.id] = u.role;
      if (!known) continue;
      if (known[u.id] === undefined) alerts.push({ kind: u.role === 'instruktor' ? 'newInstructor' : 'newCandidate', user: u });
      else if (known[u.id] !== 'instruktor' && u.role === 'instruktor') alerts.push({ kind: 'newInstructor', user: u });
    }
    return { alerts, known: next };
  }
  for (const b of list || []) {
    const before = known ? parse(known[b.id]) : undefined;
    const st = { s: b.status, r: hasReport(b), m: before?.m || false, d: before?.d || false };
    if (!known) {
      // ngarkimi i parë: asgjë nuk njoftohet, por kujtesat që vlejnë tani shënohen si të dhëna
      st.m = startsSoon(b, now);
      st.d = role === 'instruktor' && reportDue(b, now);
      next[b.id] = encode(st);
      continue;
    }
    const push = (kind) => alerts.push({ kind, booking: b });
    if (role === 'instruktor') {
      if (b.status === 'ne_pritje' && before === undefined) push('request');
      if (b.status === 'anuluar' && (before?.s === 'ne_pritje' || before?.s === 'konfirmuar')) push('cancelled');
      if (reportDue(b, now) && !st.d) { push('reportDue'); st.d = true; }
    } else {
      if (before && before.s !== b.status && (b.status === 'konfirmuar' || b.status === 'refuzuar')) push(b.status);
      if (before && !before.r && st.r) push('report');
    }
    if (startsSoon(b, now) && !st.m) { push('reminder'); st.m = true; }
    next[b.id] = encode(st);
  }
  return { alerts, known: next };
}

/** Pika e kuqe e adminit: kandidatët që ende nuk kanë instruktor kryesor. */
export function unassignedCount(users) {
  return (users || []).filter((u) => u.role === 'kandidat' && u.primary_instructor_id == null).length;
}

/** Pika e kuqe e instruktorit: kërkesat në pritje + orët e mbaruara pa raport. */
export function pendingCount(list, now = Date.now()) {
  return (list || []).filter((b) => b.status === 'ne_pritje' || reportDue(b, now)).length;
}

/** Numri mbi ikonën e aplikacionit të instaluar (Badging API), nëse shfletuesi e mbështet. */
export function setAppBadge(count) {
  if (typeof navigator === 'undefined') return;
  try {
    if (count > 0) navigator.setAppBadge?.(count)?.catch?.(() => {});
    else navigator.clearAppBadge?.()?.catch?.(() => {});
  } catch {}
}
