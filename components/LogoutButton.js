'use client';

import Icon from '@/components/Icon';

// Para daljes fshihen të dhënat private në pajisje (cache dhe localStorage).
// Përdoret brenda një <form> me server action signOut.
export default function LogoutButton({ block = false }) {
  function clearPrivate() {
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('autoshkolla:') && !k.startsWith('autoshkolla:score:'))
        .forEach((k) => localStorage.removeItem(k));
    } catch {}
    navigator.serviceWorker?.controller?.postMessage('clear-private');
  }

  if (block) {
    return (
      <button className="btn btn-secondary btn-block" onClick={clearPrivate}>
        <Icon name="logout" size={18} /> Dil nga llogaria
      </button>
    );
  }
  return (
    <button className="icon-btn" aria-label="Dil nga llogaria" title="Dil" onClick={clearPrivate}>
      <Icon name="logout" size={18} />
    </button>
  );
}
