import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-1/2 z-[110] flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-500/40 bg-[#1a150b]/95 px-4 py-2 text-xs font-medium text-amber-200 shadow-lg backdrop-blur-md"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
      <span className="whitespace-nowrap">
        Huna intaneti — unatumia nakala iliyohifadhiwa.
      </span>
    </div>
  );
};
