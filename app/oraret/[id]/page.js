import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSlot } from '@/lib/queries';
import { getCurrentUser } from '@/lib/user';
import { parseId } from '@/lib/validation';
import { formatDayLabel, formatEndTime, formatTime } from '@/lib/format';
import BookButton from '@/components/BookButton';
import Distance from '@/components/Distance';
import Icon from '@/components/Icon';

export const dynamic = 'force-dynamic';

function Row({ icon, label, children }) {
  return (
    <div className="row-link d-row">
      <span className="list-icon"><Icon name={icon} size={18} /></span>
      <dl className="grow" style={{ margin: 0 }}>
        <dt>{label}</dt>
        <dd>{children}</dd>
      </dl>
    </div>
  );
}

export default async function SlotDetailsPage({ params }) {
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) notFound();

  const [slot, user] = await Promise.all([getSlot(id), getCurrentUser()]);
  if (!slot) notFound();

  const isPast = new Date(slot.starts_at) <= new Date();
  const hasLocation = slot.lat != null && slot.lng != null;

  return (
    <>
      <Link href="/oraret" className="back"><Icon name="chevronLeft" size={18} />Oraret</Link>

      <div className="detail">
        <div className="d-head">
          <p className="d-day">{formatDayLabel(slot.starts_at)}</p>
          <h1 className="d-time tabular">{formatTime(slot.starts_at)}–{formatEndTime(slot.starts_at, slot.duration_min)}</h1>
          <p className="d-sub">
            Orë vozitjeje · Kategoria {slot.category}
            <span className={`st ${slot.is_taken ? 'st-taken' : 'st-free'}`}>{slot.is_taken ? 'E zënë' : <><i />E lirë</>}</span>
          </p>
        </div>

        <div className="rows d-rows">
          <Row icon="user" label="Instruktori">{slot.instructor_name}</Row>
          <Row icon="clock" label="Kohëzgjatja">{slot.duration_min} minuta</Row>
          <Row icon="pin" label="Pika e takimit">
            {slot.meeting_point}
            {hasLocation && <Distance lat={slot.lat} lng={slot.lng} />}
          </Row>
        </div>

        {hasLocation && (
          <a
            className="btn btn-secondary d-map"
            href={`https://www.google.com/maps/dir/?api=1&destination=${slot.lat},${slot.lng}`}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="navigation" size={18} /> Udhëzimet në hartë
          </a>
        )}

        <div className="action-bar d-action">
          {!isPast && !slot.is_taken && (
            <div className="d-summary">
              <p className="d-sum-day">{formatDayLabel(slot.starts_at)}</p>
              <p className="d-sum-time tabular">{formatTime(slot.starts_at)}–{formatEndTime(slot.starts_at, slot.duration_min)}</p>
              <ul>
                <li><Icon name="check" size={16} />Instruktori e konfirmon kërkesën</li>
                <li><Icon name="bell" size={16} />Merr njoftim kur konfirmohet</li>
              </ul>
            </div>
          )}
          {isPast && <div className="notice notice-neutral">Kjo orë ka kaluar.</div>}
          {!isPast && !user && <div className="notice"><span>Për ta rezervuar këtë orë, <a className="link" href={`/hyr?callbackUrl=/oraret/${slot.id}`}>hyr në llogari</a>.</span></div>}
          {!isPast && user && user.role !== 'kandidat' && <div className="notice notice-neutral">Vetëm kandidatët mund të rezervojnë.</div>}
          {!isPast && user?.role === 'kandidat' && <BookButton slotId={slot.id} initiallyTaken={slot.is_taken} />}
        </div>
      </div>
    </>
  );
}
