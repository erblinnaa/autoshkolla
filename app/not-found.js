import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="card empty" style={{ marginTop: 24 }}>
      <strong>Faqja nuk u gjet</strong>
      <p>Lidhja mund të jetë e gabuar ose faqja është hequr.</p>
      <Link href="/" className="btn btn-block">Kthehu në ballinë</Link>
    </div>
  );
}
