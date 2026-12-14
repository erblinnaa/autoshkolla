// @ts-check
import { sql } from '@/lib/db';

/**
 * Orët e ardhshme, me informatë a janë të zëna dhe a e ka përdoruesi instruktorin të preferuar.
 * @param {number | null} [userId]
 */
export async function getUpcomingSlots(userId = null) {
  return sql`
    SELECT s.id, s.starts_at, s.duration_min, s.category, s.meeting_point,
           s.instructor_id, u.name AS instructor_name,
           EXISTS (
             SELECT 1 FROM bookings b
             WHERE b.slot_id = s.id AND b.status IN ('ne_pritje', 'konfirmuar')
           ) AS is_taken,
           EXISTS (
             SELECT 1 FROM favorite_instructors f
             WHERE f.instructor_id = s.instructor_id AND f.candidate_id = ${userId}
           ) AS is_favorite
    FROM lesson_slots s
    JOIN users u ON u.id = s.instructor_id
    WHERE s.starts_at > now()
    ORDER BY s.starts_at
    LIMIT 100
  `;
}

/**
 * @param {number} id
 */
export async function getSlot(id) {
  const rows = await sql`
    SELECT s.*, u.name AS instructor_name,
           EXISTS (
             SELECT 1 FROM bookings b
             WHERE b.slot_id = s.id AND b.status IN ('ne_pritje', 'konfirmuar')
           ) AS is_taken
    FROM lesson_slots s
    JOIN users u ON u.id = s.instructor_id
    WHERE s.id = ${id}
  `;
  return rows[0] ?? null;
}

/**
 * Rezervimet e kandidatit.
 * @param {number} candidateId
 */
export async function getCandidateBookings(candidateId) {
  return sql`
    SELECT b.id, b.status, b.created_at, b.updated_at,
           s.id AS slot_id, s.starts_at, s.duration_min, s.meeting_point,
           u.name AS instructor_name,
           r.rating, r.skills, r.notes, r.to_improve, r.duration_min AS report_minutes
    FROM bookings b
    JOIN lesson_slots s ON s.id = b.slot_id
    JOIN users u ON u.id = s.instructor_id
    LEFT JOIN lesson_reports r ON r.booking_id = b.id
    WHERE b.candidate_id = ${candidateId}
    ORDER BY s.starts_at DESC
    LIMIT 50
  `;
}

/**
 * Rezervimet në orët e instruktorit.
 * @param {number} instructorId
 */
export async function getInstructorBookings(instructorId) {
  return sql`
    SELECT b.id, b.status, b.created_at, b.updated_at,
           s.id AS slot_id, s.starts_at, s.duration_min, s.meeting_point,
           c.name AS candidate_name, (r.id IS NOT NULL) AS has_report
    FROM bookings b
    LEFT JOIN lesson_reports r ON r.booking_id = b.id
    JOIN lesson_slots s ON s.id = b.slot_id
    JOIN users c ON c.id = b.candidate_id
    WHERE s.instructor_id = ${instructorId}
      AND s.starts_at > now() - interval '1 day'
    ORDER BY (b.status = 'ne_pritje') DESC, s.starts_at
    LIMIT 100
  `;
}
