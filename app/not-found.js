import Link from 'next/link';

export const metadata = { title: 'Faqja nuk u gjet – Autoshkolla' };

export default function NotFound() {
  return (
    <div className="auth-wrap">
      <h1 className="title">Faqja nuk u gjet</h1>
      <p className="subtitle" style={{ margin: '4px 0 20px' }}>Lidhja mund të jetë e gabuar ose faqja është hequr.</p>
      <Link href="/" className="btn btn-block">Kthehu në ballinë</Link>
    </div>
  );
}
