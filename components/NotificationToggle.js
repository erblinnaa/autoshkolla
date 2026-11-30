'use client';

import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';

export default function NotificationToggle() {
  const [permission, setPermission] = useState('loading');

  useEffect(() => {
    setPermission('Notification' in window ? Notification.permission : 'unsupported');
  }, []);

  if (permission !== 'default') return null;

  return (
    <div className="notice">
      <Icon name="bell" size={18} />
      <span className="grow">Merr njoftim kur instruktori e konfirmon orën.</span>
      <button className="btn btn-sm" onClick={async () => setPermission(await Notification.requestPermission())}>Aktivizo</button>
    </div>
  );
}
