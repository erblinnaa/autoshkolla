'use client';

import { useEffect, useState } from 'react';
import { formatDateTime } from '@/lib/format';

export default function AdminInvites({ readOnly }) {
  const [invites, setInvites] = useState([]);
  const [email, setEmail] = useState('');
  const [created, setCreated] = useState(null); // { link, invite } – shfaqet vetëm një herë
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function reload() {
    fetch('/api/admin/invites', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setInvites(d)).catch(() => {});
  }
  useEffect(reload, []);

  async function create(e) {
    e.preventDefault();
    setError(''); setCopied(false); setCreated(null); setBusy(true);
    const res = await fetch('/api/admin/invites', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) { setError(data?.error || 'Ftesa nuk u krijua.'); reload(); return; }
    setCreated(data);
    setEmail('');
    setInvites((list) => [data.invite, ...list.filter((i) => i.email !== data.invite.email)]);
  }

  async function revoke(id) {
    setError('');
    const prev = invites;
    setInvites((list) => list.filter((i) => i.id !== id));
    const res = await fetch(`/api/admin/invites/${id}`, { method: 'DELETE' }).catch(() => null);
    if (!res?.ok) { setInvites(prev); setError((await res?.json().catch(() => null))?.error || 'Ftesa nuk u anulua.'); }
    if (created?.invite.id === id) setCreated(null);
  }

  async function copy() {
    try { await navigator.clipboard.writeText(created.link); setCopied(true); } catch { setCopied(false); }
  }

  const subject = 'Ftesë për instruktor – Autoshkolla';
  const message = created && `Përshëndetje,\n\nJe ftuar të bashkohesh si instruktor në aplikacionin e autoshkollës.\nHape këtë link dhe krijo llogarinë:\n${created.link}\n\nLinku vlen deri më ${formatDateTime(created.invite.expires_at)} dhe përdoret vetëm një herë.`;
  const mailto = created && `mailto:${created.invite.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
  // Gmail në shfletues: punon edhe kur kompjuteri nuk ka program email-i (mailto: nuk bën asgjë atëherë)
  const gmail = created && `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(created.invite.email)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
  const [canShare, setCanShare] = useState(false);
  useEffect(() => { setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function'); }, []);

  // Web Share API (Device API): në telefon hap menynë për Viber, WhatsApp, SMS…
  async function share() {
    try { await navigator.share({ title: subject, text: message, url: created.link }); }
    catch (err) { if (err?.name !== 'AbortError') setError('Ndarja nuk funksionoi. Përdor "Kopjo".'); }
  }

  return (
    <div className="adm-inv stack-10">
      <p className="small muted" style={{ margin: 0 }}>
        Instruktori merr një link personal që vlen 7 ditë dhe përdoret vetëm një herë.
      </p>
      {error && <div className="notice notice-error" style={{ margin: 0 }}>{error}</div>}

      <form className="adm-form" onSubmit={create}>
        <input className="input grow" style={{ minWidth: 0 }} type="email" required placeholder="email@instruktori.com" aria-label="Email-i i instruktorit"
          value={email} onChange={(e) => setEmail(e.target.value)} disabled={readOnly || busy} />
        <button className="btn" disabled={readOnly || busy}>{busy ? 'Duke krijuar…' : 'Fto'}</button>
      </form>
      {readOnly && <div className="notice notice-neutral" style={{ margin: 0 }}>Llogari demo: ftesat nuk mund të krijohen.</div>}

      {created && (
        <div className="notice notice-ok" style={{ margin: 0, display: 'block' }}>
          <strong>Ftesa u krijua për {created.invite.email}.</strong>
          <div className="adm-link" style={{ flexWrap: 'wrap' }}>
            <input className="input grow" style={{ minWidth: 0, flexBasis: '100%' }} value={created.link} readOnly onFocus={(e) => e.target.select()} aria-label="Linku i ftesës" />
            <button type="button" className="btn btn-sm btn-secondary" onClick={copy}>{copied ? 'U kopjua' : 'Kopjo'}</button>
            {canShare && <button type="button" className="btn btn-sm btn-secondary" onClick={share}>Ndaj</button>}
            <a className="btn btn-sm btn-secondary" href={gmail} target="_blank" rel="noopener noreferrer">Gmail</a>
          </div>
          <p className="small" style={{ margin: '8px 0 0' }}>
            Ruaje tani: për siguri linku nuk shfaqet më pas. <a className="link" href={mailto}>Ose hape në programin e email-it</a>.
          </p>
        </div>
      )}

      {invites.length > 0 && (
        <div className="rows">
          {invites.map((i) => (
            <div key={i.id} className="row adm-invrow">
              <div className="grow" style={{ minWidth: 0 }}>
                <span className="truncate" style={{ display: 'block' }}>{i.email}</span>
                <span className="small muted">
                  {new Date(i.expires_at) > new Date() ? `Në pritje · skadon ${formatDateTime(i.expires_at)}` : 'Ka skaduar'}
                </span>
              </div>
              {!readOnly && <button className="btn btn-sm btn-secondary" onClick={() => revoke(i.id)}>Anulo</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
