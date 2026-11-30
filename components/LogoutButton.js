'use client';

import Icon from '@/components/Icon';

// Para daljes fshihen të dhënat private në pajisje (cache dhe localStorage)
export default function LogoutButton() {
  function clearPrivate() {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('autoshkolla:') && !k.startsWith('autoshkolla:score:')).forEach((k) => localStorage.removeItem(k));
    } catch {}
    navigator.serviceWorker?.controller?.postMessage('clear-private');
  }
  return (
    <button className="icon-btn" aria-label="Dil nga llogaria" title="Dil" onClick={clearPrivate}>
      <Icon name="logout" size={18} />
    </button>
  );
}
