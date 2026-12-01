// Logjika e pastër e kufizimit (pa databazë), që testohet me node:test.

export const LIMITS = {
  'login-ip': { max: 20, windowSec: 15 * 60 },     // nga një IP: 20 tentativa / 15 min
  'login-email': { max: 5, windowSec: 15 * 60 },   // për një email: 5 tentativa / 15 min
  register: { max: 5, windowSec: 60 * 60 },        // nga një IP: 5 llogari / orë
  booking: { max: 20, windowSec: 60 },             // për përdorues: 20 rezervime / minutë
  report: { max: 20, windowSec: 60 },              // për instruktor: 20 raporte / minutë
  invite: { max: 10, windowSec: 60 * 60 },         // nga një IP: 10 tentativa pranimi ftese / orë
};

export function windowStart(now, windowSec) {
  const ms = windowSec * 1000;
  return new Date(Math.floor(now.getTime() / ms) * ms);
}

export function isAllowed(hits, max) {
  return hits <= max;
}

export function retryAfterSeconds(now, windowSec) {
  const end = windowStart(now, windowSec).getTime() + windowSec * 1000;
  return Math.max(1, Math.ceil((end - now.getTime()) / 1000));
}

/**
 * IP-ja e klientit. Në Vercel, x-forwarded-for vendoset nga Vercel dhe mbishkruan
 * vlerat e klientit, kështu që elementi i parë është i besueshëm. Jashtë Vercel
 * header-i mund të falsifikohet, ndaj nuk përdoret (kufiri sipas email-it mbetet).
 */
export function clientIpFrom(headers, env = process.env) {
  if (env.VERCEL !== '1') return 'local';
  const xff = headers.get('x-forwarded-for');
  return xff?.split(',')[0]?.trim() || 'unknown';
}
