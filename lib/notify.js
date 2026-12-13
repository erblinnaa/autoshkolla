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
 * `known` = statuset e fundit që përdoruesi ka marrë si njoftim ({ id: status }), ruhet në localStorage,
 * kështu që njoftimi del vetëm një herë edhe pas rifreskimit dhe edhe nëse ndryshimi ndodhi kur ishte larg.
 * Herën e parë (known === null) vetëm ruhet gjendja, pa njoftime.
 */
export function diffAlerts(role, known, list) {
  const next = {};
  for (const b of list || []) next[b.id] = b.status;
  if (!known) return { alerts: [], known: next };
  const alerts = [];
  for (const b of list || []) {
    const before = known[b.id];
    if (role === 'instruktor') {
      if (b.status === 'ne_pritje' && before === undefined) alerts.push({ kind: 'request', booking: b });
    } else if (before !== undefined && before !== b.status && (b.status === 'konfirmuar' || b.status === 'refuzuar')) {
      alerts.push({ kind: b.status, booking: b });
    }
  }
  return { alerts, known: next };
}

/** Sa kërkesa presin përgjigje (pika e kuqe te paneli i instruktorit). */
export function pendingCount(list) {
  return (list || []).filter((b) => b.status === 'ne_pritje').length;
}

/** Numri mbi ikonën e aplikacionit të instaluar (Badging API), nëse shfletuesi e mbështet. */
export function setAppBadge(count) {
  if (typeof navigator === 'undefined') return;
  try {
    if (count > 0) navigator.setAppBadge?.(count)?.catch?.(() => {});
    else navigator.clearAppBadge?.()?.catch?.(() => {});
  } catch {}
}
