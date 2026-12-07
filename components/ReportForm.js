'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SKILLS } from '@/lib/validation';

export default function ReportForm({ bookingId, defaultMinutes }) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [skills, setSkills] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const toggle = (k) => setSkills((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));

  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setSaving(true);
    setError('');
    const res = await fetch(`/api/bookings/${bookingId}/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ durationMin: Number(f.get('durationMin')), rating, skills, notes: f.get('notes'), toImprove: f.get('toImprove') }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) return setError((await res?.json().catch(() => null))?.error || 'Raporti nuk u ruajt.');
    router.push('/instruktori?u=raport');
    router.refresh();
  }

  return (
    <form className="pform" onSubmit={submit}>
      {error && <div className="notice notice-error">{error}</div>}

      <label className="field">
        <span className="field-label">Kohëzgjatja reale (minuta)</span>
        <input className="input" name="durationMin" type="number" min={10} max={180} defaultValue={defaultMinutes} required />
      </label>

      <div className="field">
        <span className="field-label">Aftësitë e praktikuara</span>
        <div className="chips">
          {Object.entries(SKILLS).map(([k, label]) => (
            <button type="button" key={k} className="chip" aria-pressed={skills.includes(k)} onClick={() => toggle(k)}>{label}</button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field-label">Vlerësimi i orës</span>
        <div className="rate" role="group" aria-label="Vlerësimi">
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} aria-pressed={rating === n} onClick={() => setRating(n)}>{n}</button>
          ))}
        </div>
        <span className="small muted" style={{ display: 'block', marginTop: 6 }}>1 = ka nevojë për shumë punë · 5 = shumë mirë</span>
      </div>

      <label className="field">
        <span className="field-label">Shënime</span>
        <textarea className="input textarea" name="notes" maxLength={1000} placeholder="Si shkoi ora, çka bëri mirë kandidati" />
      </label>
      <label className="field">
        <span className="field-label">Për t’u përmirësuar</span>
        <textarea className="input textarea" name="toImprove" maxLength={500} placeholder="P.sh. shikimi në pasqyrë para ndërrimit të shiritit" />
      </label>

      <button className="btn btn-block" style={{ marginTop: 18 }} disabled={saving || rating === 0 || skills.length === 0}>
        {saving ? 'Duke ruajtur…' : 'Ruaj dhe përfundo orën'}
      </button>
    </form>
  );
}
