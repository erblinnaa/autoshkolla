import NextAuth, { CredentialsSignin } from 'next-auth';
import GitHub from 'next-auth/providers/github';
import Google from 'next-auth/providers/google';
import Credentials from 'next-auth/providers/credentials';
import { sql } from '@/lib/db';
import { verifyPassword } from '@/lib/password';
import { normalizeEmail } from '@/lib/validation';
import { demoAllowed, demoBlockedReason } from '@/lib/demo';

// Llogaritë demo (për Demo Day dhe testet E2E).
// Aktivizohen vetëm në databazën demo – shih lib/demo.js.
export const DEMO_ACCOUNTS = {
  kandidat: { id: 'kandidat-1', name: 'Blerta Hoxha', role: 'kandidat' },
  instruktor: { id: 'instruktor-1', name: 'Arben Gashi', role: 'instruktor' },
  admin: { id: 'admin-1', name: 'Pronari i autoshkollës', role: 'admin' },
};
const demoEnabled = demoAllowed();
const blocked = demoBlockedReason();
if (blocked) console.warn(`[demo] ${blocked}`);

/** Fjalëkalim i saktë, por email-i ende i pakonfirmuar (migrimi 012). */
class UnverifiedEmail extends CredentialsSignin {
  code = 'unverified';
}

const providers = [];
// trim(): hapësirat e ngjitura rastësisht në Vercel e prishin OAuth-in (404 te GitHub)
const env = (k) => process.env[k]?.trim();
if (env('AUTH_GOOGLE_ID')) providers.push(Google({ clientId: env('AUTH_GOOGLE_ID'), clientSecret: env('AUTH_GOOGLE_SECRET') }));
if (env('AUTH_GITHUB_ID')) providers.push(GitHub({ clientId: env('AUTH_GITHUB_ID'), clientSecret: env('AUTH_GITHUB_SECRET') }));
// Hyrja me email dhe fjalëkalim (llogaritë krijohen te /regjistrohu)
providers.push(
  Credentials({
    id: 'email',
    name: 'Email',
    credentials: { email: {}, password: {} },
    async authorize({ email, password }) {
      const e = normalizeEmail(email);
      if (!e || !password) return null;
      const [u] = await sql`SELECT name, email, password_hash, email_verified_at FROM users WHERE auth_id = ${'email:' + e}`;
      if (!u || !(await verifyPassword(String(password), u.password_hash))) return null;
      // Mesazhi i veçantë del vetëm pas fjalëkalimit të saktë, që të mos zbulohen email-et e regjistruar
      if (!u.email_verified_at) throw new UnverifiedEmail();
      return { id: e, name: u.name, email: u.email };
    },
  }),
);
if (demoEnabled) {
  providers.push(
    Credentials({
      id: 'demo',
      name: 'Demo',
      credentials: { role: {} },
      authorize: ({ role }) => DEMO_ACCOUNTS[role] ?? null,
    }),
  );
}

export const loginOptions = {
  email: true,
  google: Boolean(process.env.AUTH_GOOGLE_ID),
  github: Boolean(process.env.AUTH_GITHUB_ID),
  demo: demoEnabled,
};

const authId = (account) => `${account.provider}:${account.providerAccountId}`;

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  pages: { signIn: '/hyr' },
  session: { strategy: 'jwt' },
  callbacks: {
    async signIn({ account, user, profile }) {
      if (!account?.providerAccountId) return false;
      const isDemo = account.provider === 'demo';
      const role = isDemo ? user.role : 'kandidat';
      await sql`
        INSERT INTO users (auth_id, name, email, image, role)
        VALUES (${authId(account)}, ${user.name || profile?.login || user.email}, ${user.email ?? null}, ${user.image ?? null}, ${role})
        ON CONFLICT (auth_id) DO UPDATE SET
          name = EXCLUDED.name,
          image = EXCLUDED.image,
          role = CASE WHEN ${isDemo} THEN EXCLUDED.role ELSE users.role END
      `;
      return true;
    },
    async jwt({ token, account }) {
      if (account) token.authId = authId(account);
      return token;
    },
    async session({ session, token }) {
      if (session.user) session.user.authId = token.authId;
      return session;
    },
  },
});
