import Icon from '@/components/Icon';

export const metadata = { title: 'Pa lidhje – Autoshkolla' };

export default function OfflinePage() {
  return (
    <div className="card empty" style={{ marginTop: 24 }}>
      <span className="list-icon"><Icon name="offline" size={22} /></span>
      <strong>Nuk ka lidhje me internet</strong>
      <p>Kjo faqe nuk është ruajtur ende në pajisje.</p>
      <a href="/teoria" className="btn btn-block">Ushtro testin teorik</a>
      <div className="spacer" />
      <a href="/rezervimet" className="btn btn-secondary btn-block">Rezervimet e ruajtura</a>
    </div>
  );
}
