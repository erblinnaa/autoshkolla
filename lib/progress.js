// @ts-check
import { sql } from '@/lib/db';

// Vlera fillestare; çdo kandidat ka numrin e vet (users.required_lessons), që e cakton admini
export const REQUIRED_LESSONS = 20;
export const LESSON_PACKAGES = [10, 15, 20, 25, 30];

/**
 * Progresi i një kandidati, i llogaritur nga databaza.
 * @param {number} candidateId
 */
export async function getCandidateProgress(candidateId) {
  // Ora llogaritet e kryer vetëm kur instruktori ka plotësuar raportin
  const [row] = await sql`
    SELECT
      (SELECT required_lessons FROM users WHERE id = ${candidateId})::int AS required,
      (SELECT COUNT(*) FROM lesson_reports r WHERE r.candidate_id = ${candidateId})::int AS done,
      (SELECT COALESCE(SUM(r.duration_min), 0) FROM lesson_reports r WHERE r.candidate_id = ${candidateId})::int AS minutes,
      (SELECT ROUND(AVG(r.rating), 1) FROM lesson_reports r WHERE r.candidate_id = ${candidateId})::float AS avg_rating,
      (SELECT COUNT(*) FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id
        WHERE b.candidate_id = ${candidateId} AND b.status IN ('ne_pritje', 'konfirmuar') AND s.starts_at > now())::int AS upcoming
  `;
  const required = row.required || REQUIRED_LESSONS;
  const percent = Math.min(100, Math.round((row.done / required) * 100));
  return { ...row, required, percent };
}
