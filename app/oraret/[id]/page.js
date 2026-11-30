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
    <div className="dl-row">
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

      <div className="page-head">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <p className="eyebrow">{formatDayLabel(slot.starts_at)}</p>
          <span className={`pill ${slot.is_taken ? 'pill-taken' : 'pill-free'}`}>{slot.is_taken ? 'E zënë' : 'E lirë'}</span>
        </div>
        <div className="detail-time tabular">{formatTime(slot.starts_at)} – {formatEndTime(slot.starts_at, slot.duration_min)}</div>
        <p className="muted">Orë vozitjeje · Kategoria {slot.category}</p>
      </div>

      <div className="card list">
        <Row icon="user" label="Instruktori">{slot.instructor_name}</Row>
        <Row icon="clock" label="Kohëzgjatja">{slot.duration_min} minuta</Row>
        <Row icon="pin" label="Pika e takimit">
          {slot.meeting_point}
          {hasLocation && <Distance lat={slot.lat} lng={slot.lng} />}
        </Row>
      </div>

      {hasLocation && (
        <a
          className="btn btn-secondary btn-block"
          style={{ marginTop: 10 }}
          href={`https://www.google.com/maps/dir/?api=1&destination=${slot.lat},${slot.lng}`}
          target="_blank"
          rel="noreferrer"
        >
          <Icon name="navigation" size={18} /> Udhëzimet në hartë
        </a>
      )}

      <div className="action-bar">
        {isPast && <div className="notice notice-neutral">Kjo orë ka kaluar.</div>}
        {!isPast && !user && <div className="notice"><span>Për ta rezervuar këtë orë, <a className="link" href={`/hyr?callbackUrl=/oraret/${slot.id}`}>hyr në llogari</a>.</span></div>}
        {!isPast && user && user.role !== 'kandidat' && <div className="notice notice-neutral">Vetëm kandidatët mund të rezervojnë.</div>}
        {!isPast && user?.role === 'kandidat' && <BookButton slotId={slot.id} initiallyTaken={slot.is_taken} />}
      </div>
    </>
  );
}
