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
