import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { getCurrentUser } from '@/lib/user';
import { LESSON_PACKAGES } from '@/lib/progress';
import { formatLongDate } from '@/lib/format';
import AdminUsers from '@/components/AdminUsers';
import AdminInvites from '@/components/AdminInvites';
import Icon from '@/components/Icon';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin – Autoshkolla' };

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
        (SELECT COUNT(*) FROM lesson_reports)::int AS done
    `,
    sql`
      SELECT u.id, u.name, u.email, u.role, u.created_at, u.required_lessons, u.primary_instructor_id,
        (SELECT COUNT(*) FROM lesson_reports r WHERE r.candidate_id = u.id)::int AS done
      FROM users u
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
      <div className="ora-head">
        <div>
          <h1 className="title">Pasqyra e autoshkollës</h1>
          <p className="subtitle">{formatLongDate(new Date())} · {stats.done} orë praktike të përfunduara gjithsej.</p>
        </div>
        {!user.is_demo && <a className="btn btn-sm btn-secondary" href="/api/admin/export" download>
          <Icon name="bookings" size={16} /> Eksporto CSV
        </a>}
      </div>

      <dl className="adm-stats">
        {cards.map(([label, value]) => (
          <div key={label}><dd className="tabular">{value}</dd><dt>{label}</dt></div>
        ))}
      </dl>

      <div className="t-cols">
        <section className="t-main" aria-labelledby="adm-users">
          <div className="t-head"><h2 id="adm-users">Përdoruesit</h2></div>
          <AdminUsers users={JSON.parse(JSON.stringify(user.is_demo ? users.map((u) => ({ ...u, email: u.email ? '•••@•••' : null })) : users))} readOnly={user.is_demo} currentId={user.id} packages={LESSON_PACKAGES} />
        </section>
        <aside className="t-side" aria-labelledby="adm-inv">
          <div className="t-head"><h2 id="adm-inv">Fto instruktor</h2></div>
          <AdminInvites readOnly={user.is_demo} />
        </aside>
      </div>
    </>
  );
}
