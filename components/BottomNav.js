'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from '@/components/Icon';

export default function BottomNav({ role }) {
  const pathname = usePathname();
  const items = [
    { href: '/', label: 'Ballina', icon: 'home' },
    { href: '/oraret', label: 'Oraret', icon: 'calendar' },
    role === 'admin'
      ? { href: '/admin', label: 'Admin', icon: 'panel' }
      : role === 'instruktor'
        ? { href: '/instruktori', label: 'Paneli', icon: 'panel' }
        : { href: '/rezervimet', label: 'Rezervimet', icon: 'bookings' },
    { href: '/teoria', label: 'Teoria', icon: 'book' },
  ];

  return (
    <nav className="tabbar" aria-label="Navigimi kryesor">
      {items.map((item) => {
        const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
        return (
          <Link key={item.href} href={item.href} className={active ? 'tab active' : 'tab'} aria-current={active ? 'page' : undefined}>
            <Icon name={item.icon} size={22} strokeWidth={active ? 2 : 1.75} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
