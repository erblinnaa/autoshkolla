// Navigimi sipas rolit. Vetëm faqe që ekzistojnë: çdo skedë e re shtohet këtu
// kur faqja e saj të jetë gati.
const NAV = {
  guest: [
    { href: '/', label: 'Ballina', icon: 'home' },
    { href: '/oraret', label: 'Oraret', icon: 'calendar' },
    { href: '/teoria', label: 'Teoria', icon: 'book' },
    { href: '/hyr', label: 'Hyr', icon: 'user' },
  ],
  kandidat: [
    { href: '/', label: 'Ballina', icon: 'home' },
    { href: '/oraret', label: 'Oraret', icon: 'calendar' },
    { href: '/rezervimet', label: 'Rezervimet', icon: 'bookings' },
    { href: '/teoria', label: 'Teoria', icon: 'book' },
    { href: '/profili', label: 'Profili', icon: 'user' },
  ],
  instruktor: [
    { href: '/', label: 'Përmbledhja', icon: 'home' },
    { href: '/instruktori', label: 'Paneli', icon: 'bookings' },
    { href: '/oraret', label: 'Oraret', icon: 'calendar' },
    { href: '/profili', label: 'Profili', icon: 'user' },
  ],
  admin: [
    { href: '/admin', label: 'Pasqyra', icon: 'panel' },
    { href: '/oraret', label: 'Oraret', icon: 'calendar' },
    { href: '/profili', label: 'Profili', icon: 'user' },
  ],
};

export function navFor(role) {
  return NAV[role] ?? NAV.guest;
}

export function isActive(href, pathname) {
  return href === '/' ? pathname === '/' : pathname.startsWith(href);
}
