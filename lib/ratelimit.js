// @ts-check
import { sql } from '@/lib/db';
import { LIMITS, windowStart, isAllowed, retryAfterSeconds, failureResult } from '@/lib/ratelimitCore';

export { LIMITS };

/**
 * Regjistron një tentativë dhe kthen { ok, retryAfter }.
 * UPSERT-i është një deklaratë e vetme, pra i sigurt edhe me kërkesa paralele.
 * Nëse tabela mungon ose databaza dështon: hyrja, regjistrimi dhe ftesat bllokohen
 * (fail-closed); rezervimet dhe raportet lejohen (fail-open). Shih LIMITS te ratelimitCore.js.
 * @param {string} name
 * @param {string | number} id
 * @param {Date} [now]
 * @returns {Promise<import('./ratelimitCore.js').LimitResult>}
 */
export async function hit(name, id, now = new Date()) {
  const limit = LIMITS[name];
  const ws = windowStart(now, limit.windowSec).toISOString();
  const key = `${name}:${id}`;
  try {
    const [row] = await sql`
      INSERT INTO rate_limits (key, window_start, hits) VALUES (${key}, ${ws}, 1)
      ON CONFLICT (key, window_start) DO UPDATE SET hits = rate_limits.hits + 1
      RETURNING hits`;
    // Pastrim i kontrolluar: rrallë, dhe maksimum 500 rreshta të vjetër për herë
    if (Math.random() < 0.02) {
      await sql`DELETE FROM rate_limits WHERE ctid IN (
                  SELECT ctid FROM rate_limits WHERE window_start < now() - interval '1 day' LIMIT 500)`;
    }
    const ok = isAllowed(row.hits, limit.max);
    return { ok, retryAfter: ok ? 0 : retryAfterSeconds(now, limit.windowSec) };
  } catch (err) {
    const result = failureResult(name);
    console.error(`[ratelimit] kufizuesi nuk funksionoi (${name}), kërkesa ${result.ok ? 'u lejua' : 'u bllokua'}:`, err.code || err.message);
    return result;
  }
}

/**
 * @param {number} retryAfter
 * @returns {Response}
 */
export function tooManyResponse(retryAfter) {
  return Response.json(
    { error: `Shumë kërkesa. Provo përsëri pas ${Math.ceil(retryAfter / 60)} minutash.` },
    { status: 429, headers: { 'Retry-After': String(retryAfter) } },
  );
}
