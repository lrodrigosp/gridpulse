import {WifiOff} from 'lucide-react';
import React from 'react';
import {useOnlineStatus} from '../../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 right-4 z-50 mx-auto flex max-w-md items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-[#1B1710] px-4 py-2.5 text-xs font-medium text-amber-300 lg:bottom-6 lg:left-auto lg:right-6"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>Sin conexión — Mostrando datos guardados localmente</span>
    </div>
  );
};
