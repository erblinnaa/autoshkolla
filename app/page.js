import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser, isInstructor } from '@/lib/user';
import { sql } from '@/lib/db';
import { formatTime, formatEndTime, formatDayLabel, formatLongDate, greeting } from '@/lib/format';
import { STATUS_LABELS } from '@/lib/validation';
import Icon from '@/components/Icon';
import TheoryProgress from '@/components/TheoryProgress';
import { getCandidateProgress } from '@/lib/progress';

export const dynamic = 'force-dynamic';

function QuickLink({ href, icon, title, text }) {
  return (
    <Link href={href} className="list-link">
      <span className="list-icon"><Icon name={icon} /></span>
      <span className="grow">
        <strong>{title}</strong>
        <span className="muted small" style={{ display: 'block' }}>{text}</span>
      </span>
      <Icon name="chevronRight" className="chev" />
    </Link>
  );
}

export default async function HomePage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <>
        <div className="page-head">
          <p className="eyebrow">Autoshkolla</p>
          <h1 className="title" style={{ fontSize: 28, marginTop: 6 }}>Orët e vozitjes, pa thirrje telefonike.</h1>
          <p className="subtitle">Shiko oraret e lira, rezervo në pak sekonda dhe merr njoftim kur instruktori konfirmon.</p>
        </div>
        <div className="card list">
          <QuickLink href="/oraret" icon="calendar" title="Oraret e lira" text="Të përditësuara në kohë reale" />
          <QuickLink href="/teoria" icon="book" title="Teoria" text="Mësime, shenja dhe teste" />
        </div>
        <p className="muted small" style={{ marginTop: 16 }}><a className="link" href="/hyr">Hyr</a> për të rezervuar.</p>
      </>
    );
  }

  if (user.role === 'admin') redirect('/admin');
  const instructor = isInstructor(user);
  const firstName = user.name.split(' ')[0];

  if (instructor) {
    const [stats] = await sql`
      SELECT
        COUNT(*) FILTER (WHERE b.status = 'ne_pritje' AND s.starts_at > now())::int AS pending,
        COUNT(*) FILTER (WHERE b.status = 'konfirmuar' AND s.starts_at::date = now()::date)::int AS today
      FROM lesson_slots s LEFT JOIN bookings b ON b.slot_id = s.id
      WHERE s.instructor_id = ${user.id}
    `;
    return (
      <>
        <div className="page-head">
          <p className="eyebrow">{formatLongDate(new Date())}</p>
          <h1 className="title" style={{ marginTop: 4 }}>{greeting()}, {firstName}</h1>
        </div>
        <div className="stats" style={{ marginTop: 0 }}>
          <div className="card stat"><strong className="tabular">{stats.pending}</strong><span>Kërkesa në pritje</span></div>
          <div className="card stat"><strong className="tabular">{stats.today}</strong><span>Orë të konfirmuara sot</span></div>
        </div>
        <h2 className="section-title">Veprime</h2>
        <div className="card list">
          <QuickLink href="/instruktori" icon="panel" title="Paneli i instruktorit" text="Kërkesat dhe orët e reja" />
          <QuickLink href="/oraret" icon="calendar" title="Të gjitha oraret" text="Pamja e kandidatëve" />
        </div>
      </>
    );
  }

  const [next] = await sql`
    SELECT s.starts_at, s.duration_min, s.meeting_point, u.name AS instructor_name, b.status
    FROM bookings b
    JOIN lesson_slots s ON s.id = b.slot_id
    JOIN users u ON u.id = s.instructor_id
    WHERE b.candidate_id = ${user.id} AND b.status IN ('ne_pritje', 'konfirmuar') AND s.starts_at > now()
    ORDER BY s.starts_at LIMIT 1
  `;
  const progress = await getCandidateProgress(user.id);

  return (
    <>
      <div className="page-head">
        <p className="eyebrow">{formatLongDate(new Date())}</p>
        <h1 className="title" style={{ marginTop: 4 }}>{greeting()}, {firstName}</h1>
      </div>

      {next ? (
        <div className="next">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="eyebrow">Ora e radhës</span>
            <span className="pill">{STATUS_LABELS[next.status]}</span>
          </div>
          <div className="next-time tabular">{formatTime(next.starts_at)} – {formatEndTime(next.starts_at, next.duration_min)}</div>
          <div className="next-date">{formatDayLabel(next.starts_at)}</div>
          <div className="next-meta">
            <span><Icon name="user" size={16} />{next.instructor_name}</span>
            <span><Icon name="pin" size={16} />{next.meeting_point}</span>
          </div>
        </div>
      ) : (
        <div className="card empty">
          <span className="list-icon"><Icon name="car" size={22} /></span>
          <strong>Nuk ke asnjë orë të rezervuar</strong>
          <p>Zgjidh një orar që të përshtatet dhe rezervoje.</p>
          <Link href="/oraret" className="btn btn-block">Shiko oraret e lira</Link>
        </div>
      )}

      <h2 className="section-title">Progresi <small>{progress.percent}%</small></h2>
      <div className="card list">
        <div className="card-pad">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="small muted">Orët praktike</span>
            <strong className="tabular">{progress.done} / {progress.required}</strong>
          </div>
          <div className="progress" style={{ margin: '8px 0 4px' }}><div style={{ width: `${progress.percent}%` }} /></div>
          <span className="small muted">{progress.upcoming} të planifikuara · {Math.round(progress.minutes / 60)} orë vozitje{progress.avg_rating ? ` · vlerësimi mesatar ${progress.avg_rating}/5` : ''}</span>
        </div>
        <TheoryProgress practicalDone={progress.done >= progress.required} />
      </div>

      <h2 className="section-title">Shkurtesa</h2>
      <div className="card list">
        <QuickLink href="/oraret" icon="calendar" title="Oraret e lira" text="Rezervo orën e radhës" />
        <QuickLink href="/rezervimet" icon="bookings" title="Rezervimet e mia" text="Statusi dhe historiku" />
        <QuickLink href="/teoria" icon="book" title="Teoria" text="Mësime, shenja dhe teste" />
      </div>
    </>
  );
}
