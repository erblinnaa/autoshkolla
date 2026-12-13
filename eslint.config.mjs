// ESLint (flat config) me rregullat zyrtare të Next.js: React, hooks, aksesueshmëri bazë, Core Web Vitals.
// Ekzekutohet me `npm run lint` dhe në CI.
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  { ignores: ['.next/**', 'node_modules/**', 'public/sw.js'] },
  ...compat.extends('next/core-web-vitals'),
  {
    rules: {
      // Avatarët e vegjël nga GitHub/Google shfaqen me <img> me qëllim: next/image do t'i kalonte
      // nëpër optimizuesin e Vercel (kosto/limite) dhe do të kërkonte domene shtesë në CSP.
      '@next/next/no-img-element': 'off',
    },
  },
];

export default config;
