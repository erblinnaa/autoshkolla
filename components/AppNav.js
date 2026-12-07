'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from '@/components/Icon';
import { navFor, isActive } from '@/lib/nav';

const ROLE_LABEL = { kandidat: 'Kandidat', instruktor: 'Instruktor', admin: 'Administrator' };

function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

/** Sidebar në desktop + shirit poshtë në telefon, nga e njëjta konfigurim. */
export default function AppNav({ user }) {
  const pathname = usePathname();
  const items = navFor(user?.role);

  return (
    <>
      <aside className="sidebar" aria-label="Navigimi kryesor">
        <Link href="/" className="brand">
          <span className="brand-mark">A</span>
          <span className="brand-name">Autoshkolla</span>
        </Link>
        <p className="side-label">{user ? ROLE_LABEL[user.role] : 'Menyja'}</p>
        <nav className="side-nav">
          {items.map((item) => {
            const active = isActive(item.href, pathname);
            return (
              <Link key={item.href} href={item.href} className={active ? 'side-link active' : 'side-link'} aria-current={active ? 'page' : undefined}>
                <Icon name={item.icon} size={19} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        {!user && (
          <div className="side-cta">
            <p>Je kandidat i ri? Krijo llogari dhe rezervo orën e parë.</p>
            <Link href="/regjistrohu" className="btn btn-sm btn-secondary">Krijo llogari</Link>
          </div>
        )}
        {user && (
          <Link href="/profili" className="side-user">
            {user.image
              ? <img className="avatar" src={user.image} alt="" referrerPolicy="no-referrer" />
              : <span className="avatar">{initials(user.name)}</span>}
            <span className="grow">
              <strong className="truncate" style={{ display: 'block' }}>{user.name}</strong>
              <span className="small muted">{ROLE_LABEL[user.role]}</span>
            </span>
          </Link>
        )}
      </aside>

      <nav className="tabbar" aria-label="Navigimi kryesor" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
        {items.map((item) => {
          const active = isActive(item.href, pathname);
          return (
            <Link key={item.href} href={item.href} className={active ? 'tab active' : 'tab'} aria-current={active ? 'page' : undefined}>
              <Icon name={item.icon} size={22} strokeWidth={active ? 2 : 1.6} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
