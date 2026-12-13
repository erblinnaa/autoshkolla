/** @type {import('next').NextConfig} */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const isDev = process.env.NODE_ENV !== 'production';

// CSP: lista e burimeve që faqja lejohet të ngarkojë. BLLOKUESE: çdo burim jashtë listës refuzohet.
// U testua më parë si Report-Only në të gjitha faqet kryesore, pa shkelje.
const csp = [
  "default-src 'self'",
  // Next.js përdor skripte inline për hidratim; në dev duhet edhe eval (Fast Refresh)
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  // Avatarët nga GitHub dhe Google
  "img-src 'self' data: blob: https://avatars.githubusercontent.com https://*.googleusercontent.com",
  "font-src 'self'", // Manrope shërbehet nga vetë aplikacioni (next/font)
  `connect-src 'self'${isDev ? ' ws: wss:' : ''}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://github.com https://accounts.google.com",
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'geolocation=(self), camera=(), microphone=(), payment=(), usb=(), interest-cohort=()' },
  { key: 'Content-Security-Policy', value: csp },
  // HTTPS i detyrueshëm vetëm në production (në localhost do të prishte http://)
  ...(isDev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]),
];

const nextConfig = {
  // Rrënja e projektit është kjo dosje (heq paralajmërimin për lockfile-in në C:\Users\HP)
  outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)),
  // Lint-i ekzekutohet veçmas (npm run lint dhe CI), që deploy-i të mos ndalet nga një paralajmërim stili
  eslint: { ignoreDuringBuilds: true },
  devIndicators: false, // pa treguesin e Next.js në dev
  poweredByHeader: false, // mos trego "X-Powered-By: Next.js"
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      {
        // Service worker duhet të lexohet gjithmonë i freskët
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        ],
      },
    ];
  },
};

export default nextConfig;
