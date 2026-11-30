import Quiz from '@/components/Quiz';

export const metadata = { title: 'Testi teorik – Autoshkolla' };

export default function TestsPage() {
  return (
    <>
      <div className="page-head">
        <h1 className="title">Testi teorik</h1>
        <p className="subtitle">Ushtro pyetjet e provimit. Funksionon edhe pa internet.</p>
      </div>
      <Quiz />
    </>
  );
}
