import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { getCurrentUser } from '@/lib/user';
import { REQUIRED_LESSONS } from '@/lib/progress';
import { formatLongDate } from '@/lib/format';
import AdminUsers from '@/components/AdminUsers';
import Icon from '@/components/Icon';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') redirect('/');

  const [[stats], users] = await Promise.all([
    sql`
      SELECT
        (SELECT COUNT(*) FROM users WHERE role = 'kandidat')::int AS candidates,
        (SELECT COUNT(*) FROM users WHERE role = 'instruktor')::int AS instructors,
        (SELECT COUNT(*) FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id
           WHERE b.status IN ('ne_pritje','konfirmuar') AND s.starts_at >= date_trunc('week', now()) AND s.starts_at < date_trunc('week', now()) + interval '7 days')::int AS week,
        (SELECT COUNT(*) FROM bookings WHERE status = 'ne_pritje')::int AS pending,
        (SELECT COUNT(*) FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id
           WHERE b.status = 'konfirmuar' AND s.starts_at < now())::int AS done
    `,
    sql`
      SELECT u.id, u.name, u.email, u.role, u.created_at,
        COUNT(b.id) FILTER (WHERE b.status = 'konfirmuar' AND s.starts_at < now())::int AS done
      FROM users u
      LEFT JOIN bookings b ON b.candidate_id = u.id
      LEFT JOIN lesson_slots s ON s.id = b.slot_id
      GROUP BY u.id
      ORDER BY u.role, u.name
    `,
  ]);

  const cards = [
    ['Kandidatë', stats.candidates],
    ['Instruktorë', stats.instructors],
    ['Rezervime këtë javë', stats.week],
    ['Në pritje', stats.pending],
  ];

  return (
    <>
      <div className="page-head">
        <p className="eyebrow">{formatLongDate(new Date())}</p>
        <h1 className="title" style={{ marginTop: 4 }}>Pasqyra e autoshkollës</h1>
      </div>

      <div className="stats" style={{ marginTop: 0 }}>
        {cards.map(([label, value]) => (
          <div key={label} className="card stat"><strong className="tabular">{value}</strong><span>{label}</span></div>
        ))}
      </div>
      <p className="small muted" style={{ marginTop: 10 }}>{stats.done} orë praktike të përfunduara gjithsej.</p>

      <div className="row" style={{ justifyContent: 'space-between', margin: '24px 0 10px' }}>
        <h2 className="section-title" style={{ margin: 0 }}>Përdoruesit</h2>
        {!user.is_demo && <a className="btn btn-sm btn-secondary" href="/api/admin/export" download>
          <Icon name="bookings" size={16} /> Eksporto CSV
        </a>}
      </div>
      <AdminUsers users={JSON.parse(JSON.stringify(user.is_demo ? users.map((u) => ({ ...u, email: u.email ? '•••@•••' : null })) : users))} readOnly={user.is_demo} currentId={user.id} required={REQUIRED_LESSONS} />
    </>
  );
}
