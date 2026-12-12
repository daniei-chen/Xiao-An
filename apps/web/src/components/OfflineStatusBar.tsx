import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineStatusBar: React.FC = () => {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div className="v100-offline-bar" role="status" aria-live="polite">
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <WifiOff size={14} color="var(--accent)" />
        <span>当前处于离线模式 · 全部题库与本地进度正常可用，联网后自动同步</span>
      </span>
    </div>
  );
};
