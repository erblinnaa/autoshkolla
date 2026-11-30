import { sql } from '@/lib/db';

// Numri i orëve praktike që kërkon autoshkolla para provimit (kategoria B)
export const REQUIRED_LESSONS = 20;

/** Progresi i një kandidati, i llogaritur nga databaza. */
export async function getCandidateProgress(candidateId) {
  // Ora llogaritet e kryer vetëm kur instruktori ka plotësuar raportin
  const [row] = await sql`
    SELECT
      (SELECT COUNT(*) FROM lesson_reports r WHERE r.candidate_id = ${candidateId})::int AS done,
      (SELECT COALESCE(SUM(r.duration_min), 0) FROM lesson_reports r WHERE r.candidate_id = ${candidateId})::int AS minutes,
      (SELECT ROUND(AVG(r.rating), 1) FROM lesson_reports r WHERE r.candidate_id = ${candidateId})::float AS avg_rating,
      (SELECT COUNT(*) FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id
        WHERE b.candidate_id = ${candidateId} AND b.status IN ('ne_pritje', 'konfirmuar') AND s.starts_at > now())::int AS upcoming
  `;
  const percent = Math.min(100, Math.round((row.done / REQUIRED_LESSONS) * 100));
  return { ...row, required: REQUIRED_LESSONS, percent };
}
