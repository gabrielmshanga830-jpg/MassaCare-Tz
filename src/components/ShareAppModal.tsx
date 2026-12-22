import React, { useState } from 'react';
import {
  Share2,
  Copy,
  Check,
  MessageCircle,
  MessageSquare,
  X,
  QrCode,
  ExternalLink,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

interface ShareAppContentProps {
  shareUrl?: string;
  title?: string;
  message?: string;
  compact?: boolean;
}

export const ShareAppContent: React.FC<ShareAppContentProps> = ({
  shareUrl,
  title = 'MassaCare Tz — Massage ya Kitaalamu',
  message = 'Jaribu MassaCare Tz — app ya kuweka miadi ya massage ya kitaalamu Tanzania. Fungua hapa:',
  compact = false,
}) => {
  const [copied, setCopied] = useState(false);
  const url =
    shareUrl?.trim() ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  const fullText = `${message} ${url}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title,
          text: message,
          url,
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      await handleCopy();
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(fullText)}`;
  const smsUrl = `sms:?body=${encodeURIComponent(fullText)}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#c9a84c]/25 bg-[#121212] p-4">
        <div className="rounded-xl bg-white p-3 shadow-md">
          <QRCodeSVG
            value={url || 'https://massacare.tz'}
            size={compact ? 148 : 176}
            level="M"
            includeMargin={false}
          />
        </div>
        <div className="flex items-center gap-1.5 text-xs text-[#a8a29e]">
          <QrCode className="h-3.5 w-3.5 text-[#c9a84c]" />
          <span>Mwambie mtu a-scan QR hii kwa kamera ya simu</span>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#1c1c1c] p-2">
        <input
          type="text"
          readOnly
          value={url}
          className="min-w-0 flex-1 bg-transparent px-2 text-xs text-[#f5efe6] outline-none"
          aria-label="Kiungo cha App"
        />
        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
            copied
              ? 'bg-emerald-500 text-[#0d0d0d]'
              : 'bg-[#c9a84c] text-[#0d0d0d] hover:bg-[#d8b85e]'
          }`}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Imenakiliwa!' : 'Nakili Link'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-bold text-[#0b1f12] transition hover:brightness-110"
        >
          <MessageCircle className="h-4 w-4" />
          <span>WhatsApp</span>
        </a>

        <a
          href={smsUrl}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#c9a84c]/40 bg-[#1e1e1e] px-4 py-2.5 text-sm font-semibold text-[#f5efe6] transition hover:border-[#c9a84c]"
        >
          <MessageSquare className="h-4 w-4 text-[#c9a84c]" />
          <span>Tuma SMS</span>
        </a>

        <button
          type="button"
          onClick={handleNativeShare}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#1e1e1e] px-4 py-2.5 text-sm font-semibold text-[#f5efe6] transition hover:bg-white/10 cursor-pointer"
        >
          <Share2 className="h-4 w-4 text-[#c9a84c]" />
          <span>Shiriki Nyingine</span>
        </button>
      </div>

      {!compact && url && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-1.5 text-xs text-[#c9a84c] hover:underline"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>Fungua kiungo kwenye tab mpya</span>
        </a>
      )}
    </div>
  );
};

interface ShareAppButtonProps {
  shareUrl?: string;
  label?: string;
  variant?: 'primary' | 'outline' | 'compact' | 'icon';
  className?: string;
}

export const ShareAppButton: React.FC<ShareAppButtonProps> = ({
  shareUrl,
  label = 'Shiriki App',
  variant = 'outline',
  className = '',
}) => {
  const [open, setOpen] = useState(false);

  let btnClass =
    'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition cursor-pointer ';
  if (variant === 'primary') {
    btnClass += 'bg-[#c9a84c] px-4 py-2.5 text-sm text-[#0d0d0d] hover:bg-[#d8b85e]';
  } else if (variant === 'compact') {
    btnClass +=
      'border border-[#c9a84c]/40 bg-[#1a1a1a] px-3 py-1.5 text-xs text-[#e5c97a] hover:bg-[#c9a84c]/15';
  } else if (variant === 'icon') {
    btnClass +=
      'h-9 w-9 border border-white/15 bg-[#1a1a1a] text-[#e5c97a] hover:border-[#c9a84c]/60';
  } else {
    btnClass +=
      'border border-[#c9a84c]/45 bg-[#161616]/90 px-4 py-2.5 text-sm text-[#e5c97a] hover:bg-[#c9a84c]/15';
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${btnClass} ${className}`}
        aria-label={label}
        title={label}
      >
        <Share2 className="h-4 w-4 shrink-0" />
        {variant !== 'icon' && <span>{label}</span>}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[125] flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#c9a84c]/30 bg-[#141414] p-5 text-[#f5efe6] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#f5efe6]">
                  Shiriki MassaCare Tz
                </h3>
                <p className="text-xs text-[#a8a29e]">
                  Tuma link kwa WhatsApp, SMS au QR Code
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-[#a8a29e] transition hover:bg-white/10 hover:text-white"
                aria-label="Funga"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ShareAppContent shareUrl={shareUrl} compact />
          </div>
        </div>
      )}
    </>
  );
};
