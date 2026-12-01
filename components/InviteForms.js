'use client';

import { useActionState } from 'react';
import { acceptInviteNew, acceptInviteExisting } from '@/lib/inviteActions';

export function InviteNewForm({ token, email }) {
  const [state, action, pending] = useActionState(acceptInviteNew.bind(null, token), null);
  return (
    <form action={action} className="stack-10">
      {state?.error && <div className="notice notice-error" style={{ margin: 0 }}>{state.error}</div>}
      <label><span className="field-label">Email</span>
        <input className="input" value={email} readOnly disabled autoComplete="email" /></label>
      <label><span className="field-label">Emri dhe mbiemri</span>
        <input className="input" name="name" autoComplete="name" required minLength={3} maxLength={80} /></label>
      <label><span className="field-label">Fjalëkalimi</span>
        <input className="input" name="password" type="password" autoComplete="new-password" required minLength={8} />
        <span className="small muted">Të paktën 8 shenja, me të paktën një numër.</span></label>
      <button className="btn btn-block" disabled={pending}>{pending ? 'Duke krijuar…' : 'Krijo llogarinë e instruktorit'}</button>
    </form>
  );
}

export function InviteExistingButton({ token }) {
  const [state, action, pending] = useActionState(acceptInviteExisting.bind(null, token), null);
  return (
    <form action={action} className="stack-10">
      {state?.error && <div className="notice notice-error" style={{ margin: 0 }}>{state.error}</div>}
      <button className="btn btn-block" disabled={pending}>{pending ? 'Duke pranuar…' : 'Prano ftesën'}</button>
    </form>
  );
}
