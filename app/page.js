import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser, isInstructor } from '@/lib/user';
import { sql } from '@/lib/db';
import { formatTime, formatEndTime, formatDayLabel, formatDateTime, formatLongDate, greeting } from '@/lib/format';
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

  const [[next], progress, activity, [teacher]] = await Promise.all([
    sql`
      SELECT s.starts_at, s.duration_min, s.meeting_point, u.name AS instructor_name, b.status
      FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id JOIN users u ON u.id = s.instructor_id
      WHERE b.candidate_id = ${user.id} AND b.status IN ('ne_pritje', 'konfirmuar') AND s.starts_at > now()
      ORDER BY s.starts_at LIMIT 1`,
    getCandidateProgress(user.id),
    // Aktiviteti i fundit: rezervimet dhe raportet, nga databaza
    sql`
      SELECT * FROM (
        SELECT 'raport' AS kind, r.created_at AS at, s.starts_at, u.name AS who, r.rating
        FROM lesson_reports r JOIN bookings b ON b.id = r.booking_id JOIN lesson_slots s ON s.id = b.slot_id JOIN users u ON u.id = r.instructor_id
        WHERE r.candidate_id = ${user.id}
        UNION ALL
        SELECT b.status AS kind, b.updated_at AS at, s.starts_at, u.name AS who, NULL
        FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id JOIN users u ON u.id = s.instructor_id
        WHERE b.candidate_id = ${user.id} AND b.status <> 'perfunduar'
      ) x ORDER BY at DESC LIMIT 5`,
    sql`
      SELECT u.name, COUNT(*)::int AS lessons
      FROM bookings b JOIN lesson_slots s ON s.id = b.slot_id JOIN users u ON u.id = s.instructor_id
      WHERE b.candidate_id = ${user.id} AND b.status = 'konfirmuar'
      GROUP BY u.name ORDER BY lessons DESC LIMIT 1`,
  ]);

  const remaining = Math.max(0, progress.required - progress.done);
  const when = (v) => formatDateTime(v).replace(/^(Sot|Nesër)/, (m) => m.toLowerCase());
  const ACT = {
    raport: (a) => `Ora e ${formatDayLabel(a.starts_at).toLowerCase()} u përfundua · ${a.rating}/5`,
    konfirmuar: (a) => `${a.who} e konfirmoi orën ${when(a.starts_at)}`,
    ne_pritje: (a) => `Kërkove orën ${when(a.starts_at)}`,
    refuzuar: (a) => `Ora ${when(a.starts_at)} nuk u pranua`,
    anuluar: (a) => `Anulove orën ${when(a.starts_at)}`,
  };

  return (
    <>
      <div className="page-head">
        <p className="eyebrow">{formatLongDate(new Date())}</p>
        <h1 className="title" style={{ marginTop: 4 }}>{greeting()}, {firstName}</h1>
        <p className="subtitle">
          {remaining === 0 ? 'I ke përfunduar orët praktike.' : `Edhe ${remaining} orë praktike deri te provimi.`}
        </p>
      </div>

      <div className="home-grid">
        <div className="home-main">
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
            <div className="card card-pad row" style={{ gap: 16 }}>
              <span className="list-icon"><Icon name="car" size={20} /></span>
              <div className="grow">
                <strong>Asnjë orë e planifikuar</strong>
                <div className="small muted">Zgjidh një orar që të përshtatet.</div>
              </div>
              <Link href="/oraret" className="btn btn-sm">Rezervo</Link>
            </div>
          )}

          <section className="card card-pad">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
              <h2 className="card-title">Orët praktike</h2>
              <span className="tabular"><strong style={{ fontSize: 20 }}>{progress.done}</strong><span className="muted"> / {progress.required}</span></span>
            </div>
            <div className="lesson-track" style={{ gridTemplateColumns: `repeat(${Math.min(progress.required, 30)}, 1fr)` }} aria-label={`${progress.done} nga ${progress.required} orë`}>
              {Array.from({ length: progress.required }, (_, i) => (
                <span key={i} className={i < progress.done ? 'done' : i < progress.done + progress.upcoming ? 'planned' : ''} />
              ))}
            </div>
            <div className="legend small muted">
              <span><i className="done" />E kryer</span>
              <span><i className="planned" />E planifikuar</span>
              <span>{Math.round(progress.minutes / 60)} orë vozitje{progress.avg_rating ? ` · mesatarja ${progress.avg_rating}/5` : ''}</span>
            </div>
          </section>

          <section className="card">
            <h2 className="card-title card-pad" style={{ paddingBottom: 0 }}>Aktiviteti i fundit</h2>
            {activity.length === 0
              ? <p className="card-pad small muted">Rezervimet dhe raportet e instruktorit do të shfaqen këtu.</p>
              : (
                <ul className="timeline">
                  {activity.map((a, i) => (
                    <li key={i}>
                      <span className={`dot dot-${a.kind}`} />
                      <span className="grow">{(ACT[a.kind] || ACT.ne_pritje)(a)}</span>
                      <span className="small muted tabular">{formatDayLabel(a.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
          </section>
        </div>

        <aside className="home-side">
          <section className="card card-pad">
            <h2 className="card-title">Teoria</h2>
            <TheoryProgress practicalDone={progress.done >= progress.required} />
            <Link href="/teoria" className="link small" style={{ marginTop: 10 }}>Vazhdo me mësimet <Icon name="chevronRight" size={14} /></Link>
          </section>

          {teacher && (
            <section className="card card-pad row" style={{ gap: 12 }}>
              <span className="avatar">{teacher.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
              <div className="grow">
                <div className="small muted">Instruktori yt</div>
                <strong>{teacher.name}</strong>
              </div>
              <span className="small muted tabular">{teacher.lessons} orë</span>
            </section>
          )}

          <Link href="/rezervimet" className="card card-pad row side-link-card">
            <Icon name="bookings" size={18} />
            <span className="grow">Rezervimet dhe historiku</span>
            <Icon name="chevronRight" size={16} className="chev" />
          </Link>
        </aside>
      </div>
    </>
  );
}
