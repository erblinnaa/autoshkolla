export const metadata = { title: 'Pa lidhje – Autoshkolla' };

export default function OfflinePage() {
  return (
    <div className="auth-wrap">
      <h1 className="title">Nuk ka lidhje me internet</h1>
      <p className="subtitle" style={{ margin: '4px 0 20px' }}>Kjo faqe nuk është ruajtur ende në pajisje.</p>
      <div className="stack-10">
        {/* <a> me qëllim (jo <Link>): offline duhet ngarkim i plotë, që faqen ta shërbejë service worker-i */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/teoria" className="btn btn-block">Ushtro testin teorik</a>
        <a href="/rezervimet" className="btn btn-secondary btn-block">Rezervimet e ruajtura</a>
      </div>
    </div>
  );
}
