import { sql } from '@/lib/db';
import { LIMITS, windowStart, isAllowed, retryAfterSeconds } from '@/lib/ratelimitCore';

export { LIMITS };

/**
 * Regjistron një tentativë dhe kthen { ok, retryAfter }.
 * UPSERT-i është një deklaratë e vetme, pra i sigurt edhe me kërkesa paralele.
 * Nëse tabela mungon ose databaza dështon: lejohet (fail-open) dhe shkruhet gabim në log,
 * që një problem i kufizuesit të mos e bllokojë gjithë aplikacionin.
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
    console.error('[ratelimit] kufizuesi nuk funksionoi, kërkesa u lejua:', err.code || err.message);
    return { ok: true, retryAfter: 0 };
  }
}

export function tooManyResponse(retryAfter) {
  return Response.json(
    { error: `Shumë kërkesa. Provo përsëri pas ${Math.ceil(retryAfter / 60)} minutash.` },
    { status: 429, headers: { 'Retry-After': String(retryAfter) } },
  );
}
