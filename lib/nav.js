// @ts-check
// Navigimi sipas rolit. Vetëm faqe që ekzistojnë: çdo skedë e re shtohet këtu
// kur faqja e saj të jetë gati.
/** @type {Record<string, { href: string, label: string, icon: string }[]>} */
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
    { href: '/', label: 'Ballina', icon: 'home' },
    { href: '/instruktori', label: 'Paneli', icon: 'bookings' },
    { href: '/oraret', label: 'Oraret', icon: 'calendar' },
    { href: '/profili', label: 'Profili', icon: 'user' },
  ],
  admin: [
    { href: '/admin', label: 'Ballina', icon: 'home' },
    { href: '/oraret', label: 'Oraret', icon: 'calendar' },
    { href: '/profili', label: 'Profili', icon: 'user' },
  ],
};

/**
 * @param {string | null | undefined} role
 * @returns {{ href: string, label: string, icon: string }[]}
 */
export function navFor(role) {
  return NAV[/** @type {string} */ (role)] ?? NAV.guest;
}

/**
 * @param {string} href
 * @param {string} pathname
 * @returns {boolean}
 */
export function isActive(href, pathname) {
  return href === '/' ? pathname === '/' : pathname.startsWith(href);
}
