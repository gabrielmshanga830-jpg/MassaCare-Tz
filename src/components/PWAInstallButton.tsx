import React, { useState } from 'react';
import { Download, Share, PlusSquare, Check, X, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'outline' | 'compact' | 'card';
  className?: string;
  label?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'outline',
  className = '',
  label = 'Sakinisha App',
}) => {
  const { canInstall, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div
          className={`flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300 ${className}`}
        >
          <Check className="h-4 w-4 shrink-0" />
          <span>MassaCare Tz tayari imesakinishwa kwenye kifaa chako.</span>
        </div>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (canInstall) {
      const accepted = await install();
      if (accepted) {
        setJustInstalled(true);
      }
      return;
    }
    setShowGuide(true);
  };

  if (justInstalled) {
    return (
      <div
        className={`inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-300 ${className}`}
      >
        <Check className="h-4 w-4" />
        <span>Imesakinishwa!</span>
      </div>
    );
  }

  let buttonClass =
    'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer ';

  if (variant === 'primary') {
    buttonClass +=
      'bg-[#c9a84c] text-[#0d0d0d] hover:bg-[#d8b85e] active:scale-[0.99]';
  } else if (variant === 'compact') {
    buttonClass +=
      'border border-[#c9a84c]/40 bg-[#1a1a1a] px-3 py-1.5 text-xs text-[#e5c97a] hover:bg-[#c9a84c]/15';
  } else if (variant === 'card') {
    buttonClass +=
      'w-full border border-[#c9a84c]/40 bg-[#171717] py-3 text-[#f5efe6] hover:border-[#c9a84c] hover:bg-[#1f1f1f]';
  } else {
    buttonClass +=
      'border border-[#c9a84c]/45 bg-[#161616]/90 text-[#e5c97a] hover:bg-[#c9a84c]/15';
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`${buttonClass} ${className}`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[120] flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#c9a84c]/30 bg-[#141414] p-5 text-[#f5efe6] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#c9a84c]/15 text-[#c9a84c]">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#f5efe6]">
                    Weka MassaCare kwenye Simu
                  </h3>
                  <p className="text-xs text-[#a8a29e]">
                    Itafunguka kama App kamili bila Play Store
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1.5 text-[#a8a29e] transition hover:bg-white/10 hover:text-white"
                aria-label="Funga"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-3 text-sm text-[#e7e5e4]">
                <li className="flex items-start gap-3 rounded-xl bg-[#1e1e1e] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#c9a84c] text-xs font-bold text-[#0d0d0d]">
                    1
                  </span>
                  <span>
                    Bonyeza alama ya{' '}
                    <strong className="inline-flex items-center gap-1 text-[#e5c97a]">
                      <Share className="h-3.5 w-3.5" /> Share
                    </strong>{' '}
                    chini ya Safari.
                  </span>
                </li>
                <li className="flex items-start gap-3 rounded-xl bg-[#1e1e1e] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#c9a84c] text-xs font-bold text-[#0d0d0d]">
                    2
                  </span>
                  <span>
                    Chagua{' '}
                    <strong className="inline-flex items-center gap-1 text-[#e5c97a]">
                      <PlusSquare className="h-3.5 w-3.5" /> Add to Home Screen
                    </strong>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-3 rounded-xl bg-[#1e1e1e] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#c9a84c] text-xs font-bold text-[#0d0d0d]">
                    3
                  </span>
                  <span>
                    Bonyeza <strong className="text-[#e5c97a]">Add</strong> juu
                    kulia — App itatokea kwenye skrini yako.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-sm text-[#e7e5e4]">
                <li className="flex items-start gap-3 rounded-xl bg-[#1e1e1e] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#c9a84c] text-xs font-bold text-[#0d0d0d]">
                    1
                  </span>
                  <span>
                    Fungua kiungo hiki kwenye kivinjari cha{' '}
                    <strong className="text-[#e5c97a]">Google Chrome</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3 rounded-xl bg-[#1e1e1e] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#c9a84c] text-xs font-bold text-[#0d0d0d]">
                    2
                  </span>
                  <span>
                    Bonyeza nukta tatu (⋮) juu kulia kwenye Chrome.
                  </span>
                </li>
                <li className="flex items-start gap-3 rounded-xl bg-[#1e1e1e] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#c9a84c] text-xs font-bold text-[#0d0d0d]">
                    3
                  </span>
                  <span>
                    Chagua{' '}
                    <strong className="text-[#e5c97a]">
                      Install app / Add to Home screen
                    </strong>
                    .
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-xl bg-[#c9a84c] py-2.5 text-sm font-bold text-[#0d0d0d] transition hover:bg-[#d8b85e]"
            >
              Nimeelewa
            </button>
          </div>
        </div>
      )}
    </>
  );
};
