import { sql } from '@/lib/db';

// Numri i orëve praktike që kërkon autoshkolla para provimit (kategoria B)
export const REQUIRED_LESSONS = 20;

/** Progresi i një kandidati, i llogaritur nga databaza. */
export async function getCandidateProgress(candidateId) {
  const [row] = await sql`
    SELECT
      COUNT(*) FILTER (WHERE b.status = 'konfirmuar' AND s.starts_at + make_interval(mins => s.duration_min) < now())::int AS done,
      COUNT(*) FILTER (WHERE b.status IN ('ne_pritje', 'konfirmuar') AND s.starts_at > now())::int AS upcoming,
      COALESCE(SUM(s.duration_min) FILTER (WHERE b.status = 'konfirmuar' AND s.starts_at < now()), 0)::int AS minutes
    FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id
    WHERE b.candidate_id = ${candidateId}
  `;
  const percent = Math.min(100, Math.round((row.done / REQUIRED_LESSONS) * 100));
  return { ...row, required: REQUIRED_LESSONS, percent };
}
