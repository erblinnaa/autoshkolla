// @ts-check
// Logjika e pastër e kufizimit (pa databazë), që testohet me node:test.

// failClosed: kur kufizuesi nuk punon (p.sh. bie databaza), kërkesa BLLOKOHET.
// Vlen për hyrjen, regjistrimin dhe ftesat, ku sulmet me shumë tentativa janë rrezik real.
// Rezervimet dhe raportet mbeten fail-open, sepse vetë rregullat e databazës i mbrojnë.
/** @typedef {{ ok: boolean, retryAfter: number, unavailable?: boolean }} LimitResult */

/** @type {Record<string, { max: number, windowSec: number, failClosed?: boolean }>} */
export const LIMITS = {
  'login-ip': { max: 20, windowSec: 15 * 60, failClosed: true },   // nga një IP: 20 tentativa / 15 min
  'login-email': { max: 5, windowSec: 15 * 60, failClosed: true }, // për një email: 5 tentativa / 15 min
  register: { max: 5, windowSec: 60 * 60, failClosed: true },      // nga një IP: 5 llogari / orë
  booking: { max: 20, windowSec: 60 },                             // për përdorues: 20 rezervime / minutë
  report: { max: 20, windowSec: 60 },                              // për instruktor: 20 raporte / minutë
  invite: { max: 10, windowSec: 60 * 60, failClosed: true },       // nga një IP: 10 tentativa pranimi ftese / orë
  'email-send': { max: 5, windowSec: 60 * 60, failClosed: true },  // email konfirmimi/rikthimi: 5 / orë për IP dhe për email
};

export const UNAVAILABLE_RETRY_SEC = 60;

/**
 * Çka kthen kufizuesi kur nuk mund ta kontrollojë kufirin (p.sh. databaza nuk përgjigjet).
 * @param {string} name
 * @returns {LimitResult}
 */
export function failureResult(name) {
  return LIMITS[name]?.failClosed
    ? { ok: false, retryAfter: UNAVAILABLE_RETRY_SEC, unavailable: true }
    : { ok: true, retryAfter: 0 };
}

/**
 * Mesazhi për përdoruesin kur një ose më shumë kontrolle nuk lejojnë kërkesën.
 * @param {...(LimitResult | null | undefined)} results
 * @returns {{ error: string }}
 */
export function limitError(...results) {
  if (results.some((r) => r?.unavailable)) {
    return { error: 'Shërbimi është përkohësisht i padisponueshëm. Provo përsëri pas një minute.' };
  }
  const sec = Math.max(...results.map((r) => r?.retryAfter || 0));
  return { error: `Shumë tentativa. Provo përsëri pas ${Math.ceil(sec / 60)} minutash.` };
}

/**
 * @param {Date} now
 * @param {number} windowSec
 * @returns {Date}
 */
export function windowStart(now, windowSec) {
  const ms = windowSec * 1000;
  return new Date(Math.floor(now.getTime() / ms) * ms);
}

/**
 * @param {number} hits
 * @param {number} max
 * @returns {boolean}
 */
export function isAllowed(hits, max) {
  return hits <= max;
}

/**
 * @param {Date} now
 * @param {number} windowSec
 * @returns {number}
 */
export function retryAfterSeconds(now, windowSec) {
  const end = windowStart(now, windowSec).getTime() + windowSec * 1000;
  return Math.max(1, Math.ceil((end - now.getTime()) / 1000));
}

/**
 * IP-ja e klientit. Në Vercel, x-forwarded-for vendoset nga Vercel dhe mbishkruan
 * vlerat e klientit, kështu që elementi i parë është i besueshëm. Jashtë Vercel
 * header-i mund të falsifikohet, ndaj nuk përdoret (kufiri sipas email-it mbetet).
 * @param {{ get(name: string): string | null }} headers
 * @param {Record<string, string | undefined>} [env]
 * @returns {string}
 */
export function clientIpFrom(headers, env = process.env) {
  if (env.VERCEL !== '1') return 'local';
  const xff = headers.get('x-forwarded-for');
  return xff?.split(',')[0]?.trim() || 'unknown';
}
