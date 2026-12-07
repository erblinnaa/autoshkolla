'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from '@/components/Icon';
import { navFor, isActive } from '@/lib/nav';

// Faqet e hyrjes/regjistrimit: skeda "Hyr" mbetet aktive dhe butonat e kokës fshihen në desktop
const AUTH_PATHS = ['/hyr', '/regjistrohu', '/ftesa'];

function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

/**
 * Navigimi: shirit horizontal lart në desktop, shirit poshtë në telefon.
 * `account` është forma e daljes (server component) për përdoruesin e kyçur.
 */
export default function AppNav({ user, account }) {
  const pathname = usePathname();
  const items = navFor(user?.role);
  // Në desktop, "Hyr" dhe "Profili" janë në të djathtë, jo mes lidhjeve
  const onAuthPage = AUTH_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const links = items.filter((i) => i.href !== '/hyr' && i.href !== '/profili');

  return (
    <>
      <header className="sitehead">
        <div className="sitehead-in">
          <Link href="/" className="brand" aria-label="Autoshkolla, ballina">
            <span className="brand-mark">A</span>
            <span className="brand-name">Autoshkolla</span>
          </Link>
          <nav className="site-nav" aria-label="Navigimi kryesor">
            {links.map((item) => {
              const active = isActive(item.href, pathname);
              return (
                <Link key={item.href} href={item.href} className={active ? 'active' : undefined} aria-current={active ? 'page' : undefined}>
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="site-actions">
            {onAuthPage && !user ? null : user ? (
              <>
                <Link href="/profili" className="site-user">
                  {user.image
                    ? <img className="avatar" src={user.image} alt="" referrerPolicy="no-referrer" />
                    : <span className="avatar">{initials(user.name)}</span>}
                  {user.name}
                </Link>
                {account}
              </>
            ) : (
              <>
                <Link href="/hyr" className="site-login">Hyr</Link>
                <Link href="/regjistrohu" className="btn">Krijo llogari</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <nav className="tabbar" aria-label="Navigimi kryesor" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const active = isActive(item.href, pathname) || (item.href === '/hyr' && onAuthPage);
          return (
            <Link key={item.href} href={item.href} className={active ? 'tab active' : 'tab'} aria-current={active ? 'page' : undefined}>
              <Icon name={item.icon} size={22} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
