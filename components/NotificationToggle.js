'use client';

import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';

const TEXT = {
  granted: 'Njoftimet janë aktive në këtë pajisje.',
  denied: 'Njoftimet janë të bllokuara. Mund t’i lejosh te cilësimet e shfletuesit.',
  unsupported: 'Ky shfletues nuk i mbështet njoftimet. Në iPhone, shtoje aplikacionin në ekranin kryesor.',
};

export default function NotificationToggle({ showStatus = false, text = 'Merr njoftim kur instruktori e konfirmon orën.' }) {
  const [permission, setPermission] = useState('loading');

  useEffect(() => {
    setPermission('Notification' in window ? Notification.permission : 'unsupported');
  }, []);

  if (permission === 'loading') return null;
  if (permission !== 'default') {
    return showStatus ? <div className="notice notice-neutral"><Icon name="bell" size={18} />{TEXT[permission]}</div> : null;
  }

  return (
    <div className="notice">
      <Icon name="bell" size={18} />
      <span className="grow">{text}</span>
      <button className="btn btn-sm" onClick={async () => setPermission(await Notification.requestPermission())}>Aktivizo</button>
    </div>
  );
}
