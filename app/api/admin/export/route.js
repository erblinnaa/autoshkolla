import { sql } from '@/lib/db';
import { getCurrentUser } from '@/lib/user';
import { csvCell, STATUS_LABELS } from '@/lib/validation';

export const dynamic = 'force-dynamic';

// GET /api/admin/export – të gjitha rezervimet si CSV (hapet në Excel).
// Në demo eksporti punon njësoj, por email-et fshihen (demo është publik).
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Duhet të hysh në llogari.' }, { status: 401 });
  if (user.role !== 'admin') return Response.json({ error: 'Vetëm administratori.' }, { status: 403 });

  const rows = await sql`
    SELECT b.id, to_char(s.starts_at AT TIME ZONE 'Europe/Belgrade', 'YYYY-MM-DD HH24:MI') AS koha,
           s.duration_min, s.category, s.meeting_point, i.name AS instruktori, c.name AS kandidati, c.email, b.status,
           to_char(b.created_at AT TIME ZONE 'Europe/Belgrade', 'YYYY-MM-DD HH24:MI') AS krijuar
    FROM bookings b
    JOIN lesson_slots s ON s.id = b.slot_id
    JOIN users i ON i.id = s.instructor_id
    JOIN users c ON c.id = b.candidate_id
    ORDER BY s.starts_at DESC
  `;

  const header = ['ID', 'Koha', 'Minuta', 'Kategoria', 'Pika e takimit', 'Instruktori', 'Kandidati', 'Email', 'Statusi', 'Krijuar'];
  const lines = rows.map((r) =>
    [r.id, r.koha, r.duration_min, r.category, r.meeting_point, r.instruktori, r.kandidati, user.is_demo && r.email ? '•••@•••' : r.email, STATUS_LABELS[r.status], r.krijuar]
      .map(csvCell).join(','),
  );
  // BOM që Excel t'i lexojë shkronjat ë/ç saktë
  const csv = '﻿' + [header.join(','), ...lines].join('\r\n');
  const date = new Date().toISOString().slice(0, 10);

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="rezervimet-${date}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
