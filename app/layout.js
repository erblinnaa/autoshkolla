import './globals.css';
import Link from 'next/link';
import { Manrope } from 'next/font/google';
import AuthButton from '@/components/AuthButton';
import AppNav from '@/components/AppNav';
import RegisterSW from '@/components/RegisterSW';
import { getCurrentUser } from '@/lib/user';
import { initials } from '@/lib/initials';
import { loginOptions } from '@/auth';

const font = Manrope({ subsets: ['latin', 'latin-ext'], display: 'swap' });

export const metadata = {
  title: 'Autoshkolla',
  description: 'Rezervo orët e vozitjes dhe përgatitu për provimin teorik.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg' }, // pa këtë shfletuesi kërkon /favicon.ico (404)
  appleWebApp: { capable: true, title: 'Autoshkolla', statusBarStyle: 'default' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#F7F5EF',
};

export default async function RootLayout({ children }) {
  const user = await getCurrentUser().catch(() => null);

  return (
    <html lang="sq" className={font.className}>
      <body className={user ? `role-${user.role}` : 'role-guest'}>
        {loginOptions.demo && (
          <div className="demo-banner" role="status">Modalitet demo · të dhënat janë fiktive</div>
        )}
        <AppNav user={user ? { name: user.name, image: user.image, role: user.role } : null} account={user ? <AuthButton user={user} /> : null} />
        <header className="topbar">
          <Link href="/" className="brand" aria-label="Autoshkolla, ballina">
            <span className="brand-mark">A</span>
            <span className="brand-name">Autoshkolla</span>
          </Link>
          {user && (
            <Link href="/profili" className="account" aria-label="Profili">
              {user.image
                ? <img className="avatar" src={user.image} alt="" referrerPolicy="no-referrer" />
                : <span className="avatar">{initials(user.name)}</span>}
            </Link>
          )}
        </header>

        <main className="page">{children}</main>

        
        <RegisterSW />
      </body>
    </html>
  );
}
