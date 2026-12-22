import React from 'react';
import { AlertTriangle, Megaphone } from 'lucide-react';
import { DEFAULT_APP_CONFIG } from '../types/massacare';

interface SafetyBannerProps {
  textSw?: string;
  textEn?: string;
  announcement?: string;
  announcementActive?: boolean;
}

export const SafetyBanner: React.FC<SafetyBannerProps> = ({
  textSw,
  textEn,
  announcement,
  announcementActive,
}) => {
  const swText = textSw?.trim() || DEFAULT_APP_CONFIG.safetyBannerSw;
  const enText = textEn?.trim() || DEFAULT_APP_CONFIG.safetyBannerEn;
  const liveNotice = announcementActive && announcement?.trim() ? announcement.trim() : '';

  return (
    <div className="w-full">
      {liveNotice && (
        <div
          role="status"
          className="w-full bg-[#1a1405] border-b border-[#D4AF37]/50 text-[#f5e3a4] px-3 py-1.5 text-center text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          <Megaphone className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
          <span>{liveNotice}</span>
        </div>
      )}
      <div
        role="note"
        aria-label="Sheria ya Usalama ya MassaCare Tz"
        className="w-full bg-[linear-gradient(90deg,#D4AF37,#0a5c3a)] text-[#0d0d0d] px-3 py-2 sm:py-2.5 text-center border-b-2 border-black"
      >
        <div className="max-w-5xl mx-auto space-y-0.5">
          <p className="text-[11.5px] sm:text-xs font-extrabold leading-snug">
            <AlertTriangle className="inline w-3.5 h-3.5 -mt-0.5 mr-1" />
            {swText}
          </p>
          {enText && (
            <p className="text-[10.5px] sm:text-[11px] font-semibold leading-snug text-[#111111]/90">
              {enText}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

