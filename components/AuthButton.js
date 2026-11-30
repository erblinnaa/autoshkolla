import Link from 'next/link';
import { signOut } from '@/auth';
import LogoutButton from '@/components/LogoutButton';

function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

export default function AuthButton({ user }) {
  if (!user) {
    return <Link href="/hyr" className="btn btn-sm btn-dark">Hyr</Link>;
  }

  return (
    <form className="account" action={async () => { 'use server'; await signOut({ redirectTo: '/' }); }}>
      {user.image
        ? <img className="avatar" src={user.image} alt="" referrerPolicy="no-referrer" />
        : <span className="avatar" title={user.name}>{initials(user.name)}</span>}
      <LogoutButton />
    </form>
  );
}
