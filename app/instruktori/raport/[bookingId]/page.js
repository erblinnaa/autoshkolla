import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { getCurrentUser, isInstructor } from '@/lib/user';
import { parseId } from '@/lib/validation';
import { formatDayLabel, formatEndTime, formatTime } from '@/lib/format';
import ReportForm from '@/components/ReportForm';
import Icon from '@/components/Icon';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Raporti i orës – Autoshkolla' };

export default async function ReportPage({ params }) {
  const user = await getCurrentUser();
  if (!isInstructor(user)) redirect('/');
  const id = parseId((await params).bookingId);
  if (!id) notFound();

  const [b] = await sql`
    SELECT b.id, b.status, s.instructor_id, s.starts_at, s.duration_min, c.name AS candidate_name,
           EXISTS (SELECT 1 FROM lesson_reports r WHERE r.booking_id = b.id) AS has_report
    FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id JOIN users c ON c.id = b.candidate_id
    WHERE b.id = ${id}`;
  if (!b || b.instructor_id !== user.id) notFound();

  return (
    <>
      <Link href="/instruktori" className="back"><Icon name="chevronLeft" size={18} />Paneli</Link>
      <div className="ora-head">
        <div>
          <h1 className="title">{b.candidate_name}</h1>
          <p className="subtitle">Raporti i orës · {formatDayLabel(b.starts_at)}, {formatTime(b.starts_at)}–{formatEndTime(b.starts_at, b.duration_min)}</p>
        </div>
      </div>
      {b.has_report
        ? <div className="notice notice-ok" style={{ marginTop: 24 }}>Kjo orë është regjistruar tashmë si e përfunduar.</div>
        : <ReportForm bookingId={b.id} defaultMinutes={b.duration_min} />}
    </>
  );
}
