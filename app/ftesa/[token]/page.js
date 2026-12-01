import Link from 'next/link';
import { sql } from '@/lib/db';
import { signOut } from '@/auth';
import { getCurrentUser } from '@/lib/user';
import { hashInviteToken } from '@/lib/invites';
import { inviteStatus, normalizeEmail } from '@/lib/validation';
import { formatDateTime } from '@/lib/format';
import { InviteNewForm, InviteExistingButton } from '@/components/InviteForms';
import LogoutButton from '@/components/LogoutButton';

export const dynamic = 'force-dynamic';
// Token-i është në URL: mos e dërgo te faqe të tjera dhe mos e indekso.
export const metadata = { title: 'Ftesë për instruktor – Autoshkolla', referrer: 'no-referrer', robots: { index: false, follow: false } };

const CLOSED = {
  e_panjohur: 'Ky link ftese nuk ekziston.',
  perdorur: 'Kjo ftesë është përdorur tashmë.',
  anuluar: 'Kjo ftesë është anuluar nga autoshkolla.',
  skaduar: 'Kjo ftesë ka skaduar.',
};

export default async function InvitePage({ params }) {
  const { token } = await params;
  const [invite] = String(token).length > 100 ? [] :
    await sql`SELECT email, expires_at, used_at, revoked_at FROM invites WHERE token_hash = ${hashInviteToken(token)}`;
  const status = inviteStatus(invite);
  const user = await getCurrentUser();

  if (status !== 'aktive') {
    return (
      <div className="auth-wrap">
        <h1 className="title">Ftesë për instruktor</h1>
        <div className="notice notice-error" style={{ marginTop: 16 }}>{CLOSED[status]}</div>
        <p className="small muted">Kërkoji administratorit të autoshkollës një link të ri.</p>
        <Link className="btn btn-secondary btn-block" href="/">Kthehu në ballinë</Link>
      </div>
    );
  }

  const sameEmail = user && normalizeEmail(user.email) === invite.email;
  return (
    <div className="auth-wrap">
      <p className="eyebrow">Ftesë</p>
      <h1 className="title" style={{ marginTop: 4 }}>Bashkohu si instruktor</h1>
      <p className="subtitle" style={{ marginBottom: 20 }}>
        Ftesa është për <strong>{invite.email}</strong> dhe vlen deri më {formatDateTime(invite.expires_at)}.
      </p>

      {user && sameEmail && (
        <div className="card card-pad stack-10">
          <p style={{ margin: 0 }}>Je kyçur si <strong>{user.name}</strong>. Prano ftesën me këtë llogari.</p>
          <InviteExistingButton token={token} />
        </div>
      )}

      {user && !sameEmail && (
        <div className="card card-pad stack-10">
          <p style={{ margin: 0 }}>Je kyçur me një llogari tjetër ({user.email || user.name}). Dil për ta pranuar ftesën me <strong>{invite.email}</strong>.</p>
          <form action={async () => { 'use server'; await signOut({ redirectTo: `/ftesa/${token}` }); }}>
            <LogoutButton block />
          </form>
        </div>
      )}

      {!user && (
        <>
          <div className="card card-pad"><InviteNewForm token={token} email={invite.email} /></div>
          <p className="small muted" style={{ textAlign: 'center', marginTop: 16 }}>
            Ke llogari me këtë email (p.sh. Google)?{' '}
            <Link className="link" href={`/hyr?callbackUrl=${encodeURIComponent('/ftesa/' + token)}`}>Hyr dhe prano ftesën</Link>
          </p>
        </>
      )}
    </div>
  );
}
