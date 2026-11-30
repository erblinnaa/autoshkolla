'use client';

import { useEffect } from 'react';

// Regjistron service worker-in (Java 6 – PWA dhe offline)
export default function RegisterSW() {
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.error('Service worker nuk u regjistrua:', err);
      });
    }
  }, []);
  return null;
}
