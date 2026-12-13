'use client';

import { useActionState } from 'react';
import { loginWithEmail, register } from '@/lib/authActions';
import { resendVerification, requestPasswordReset, resetPassword } from '@/lib/emailActions';

export function LoginForm({ callbackUrl }) {
  const [state, action, pending] = useActionState(loginWithEmail, null);
  return (
    <>
    <form action={action} className="stack-10">
      {state?.error && <div className="notice notice-error" style={{ margin: 0 }}>{state.error}</div>}
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <label><span className="field-label">Email</span>
        <input className="input" name="email" type="email" autoComplete="email" required /></label>
      <label><span className="field-label">Fjalëkalimi</span>
        <input className="input" name="password" type="password" autoComplete="current-password" required /></label>
      <button className="btn btn-block" disabled={pending}>{pending ? 'Duke hyrë…' : 'Hyr'}</button>
    </form>
    {state?.unverified && <div style={{ marginTop: 10 }}><ResendVerification email={state.email} /></div>}
    </>
  );
}

export function RegisterForm({ instructors = [] }) {
  const [state, action, pending] = useActionState(register, null);
  return (
    <form action={action} className="stack-10">
      {state?.error && <div className="notice notice-error" style={{ margin: 0 }}>{state.error}</div>}
      <label><span className="field-label">Emri dhe mbiemri</span>
        <input className="input" name="name" autoComplete="name" required minLength={3} maxLength={80} /></label>
      <label><span className="field-label">Email</span>
        <input className="input" name="email" type="email" autoComplete="email" required /></label>
      <label><span className="field-label">Fjalëkalimi</span>
        <input className="input" name="password" type="password" autoComplete="new-password" required minLength={8} />
        <span className="small muted">Të paktën 8 karaktere, me të paktën një numër.</span></label>
      {instructors.length > 0 && (
        <label><span className="field-label">Instruktori yt</span>
          <select className="input" name="instructorId" defaultValue="">
            <option value="">Nuk e di ende (autoshkolla ma cakton)</option>
            {instructors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
          <span className="small muted">Mund ta ndryshojë më vonë autoshkolla.</span></label>
      )}
      <button className="btn btn-block" disabled={pending}>{pending ? 'Duke krijuar…' : 'Krijo llogarinë'}</button>
    </form>
  );
}

/** "Dërgo sërish" linkun e konfirmimit (del kur hyrja ndalet sepse email-i s'është konfirmuar). */
export function ResendVerification({ email }) {
  const [state, action, pending] = useActionState(resendVerification, null);
  if (state?.ok) return <div className="notice" style={{ margin: 0 }}>{state.ok}</div>;
  return (
    <form action={action}>
      <input type="hidden" name="email" value={email || ''} />
      {state?.error && <div className="notice notice-error" style={{ margin: 0 }}>{state.error}</div>}
      <button type="submit" className="btn btn-secondary btn-block" disabled={pending}>{pending ? 'Duke dërguar…' : 'Dërgo sërish linkun e konfirmimit'}</button>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, null);
  if (state?.ok) return <div className="notice" style={{ margin: 0 }}>{state.ok}</div>;
  return (
    <form action={action} className="stack-10">
      {state?.error && <div className="notice notice-error" style={{ margin: 0 }}>{state.error}</div>}
      <label><span className="field-label">Email-i i llogarisë</span>
        <input className="input" name="email" type="email" autoComplete="email" required /></label>
      <button className="btn btn-block" disabled={pending}>{pending ? 'Duke dërguar…' : 'Dërgo linkun'}</button>
    </form>
  );
}

export function ResetForm({ token }) {
  const [state, action, pending] = useActionState(resetPassword, null);
  return (
    <form action={action} className="stack-10">
      {state?.error && <div className="notice notice-error" style={{ margin: 0 }}>{state.error}</div>}
      <input type="hidden" name="token" value={token} />
      <label><span className="field-label">Fjalëkalimi i ri</span>
        <input className="input" name="password" type="password" autoComplete="new-password" required minLength={8} />
        <span className="small muted">Të paktën 8 karaktere, me të paktën një numër.</span></label>
      <label><span className="field-label">Përsërite fjalëkalimin</span>
        <input className="input" name="password2" type="password" autoComplete="new-password" required minLength={8} /></label>
      <button className="btn btn-block" disabled={pending}>{pending ? 'Duke ruajtur…' : 'Ruaj fjalëkalimin'}</button>
    </form>
  );
}
