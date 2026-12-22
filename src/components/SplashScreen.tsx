import React from 'react';
import { HERO_SPA_IMAGE } from '../data/therapists';
import { AppConfig, AppRole } from '../types/massacare';
import { ShieldCheck, Sparkles, User, HeartHandshake, ArrowRight } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { ShareAppButton } from './ShareAppModal';

interface SplashScreenProps {
  onChooseRole: (role: AppRole) => void;
  appConfig?: AppConfig;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onChooseRole, appConfig }) => {
  const citiesDisplay = appConfig?.citiesText?.trim()
    ? appConfig.citiesText
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
        .slice(0, 5)
        .join(' · ')
    : 'Dar es Salaam · Arusha · Mwanza · Dodoma';
  return (
    <div className="relative min-h-screen w-full overflow-y-auto bg-[#0d0d0d] text-zinc-100 flex items-center justify-center p-5 sm:p-8">
      {/* Atmospheric sanctuary photography */}
      <img
        src={HERO_SPA_IMAGE}
        alt="Chumba cha tiba na utulivu cha MassaCare Tz"
        referrerPolicy="no-referrer"
        className="fixed inset-0 h-full w-full object-cover object-center opacity-35 pointer-events-none"
      />
      <div className="fixed inset-0 bg-[radial-gradient(circle_at_center,rgba(10,58,34,0.65),rgba(13,13,13,0.95))] pointer-events-none" />

      {/* Content */}
      <div className="relative z-10 w-full max-w-md mx-auto flex flex-col items-center text-center gap-5 py-6">
        <div className="flex items-center gap-2 text-[#D4AF37] text-[11px] font-medium tracking-[0.18em] uppercase">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>{citiesDisplay}</span>
        </div>

        <div className="space-y-1.5">
          <h1 className="font-serif-brand text-5xl sm:text-6xl font-semibold tracking-tight leading-none text-white">
            Massa<span className="text-[#D4AF37]">Care</span> Tz
          </h1>
          <p className="text-sm text-zinc-300">
            Massage ya Kitaalamu • Salama • Ya Kuaminika
          </p>
        </div>

        {/* Bilingual Safety Rule Box */}
        <div className="w-full bg-[#2a1a00]/90 border border-[#D4AF37]/60 rounded-2xl p-4 text-left space-y-1.5 shadow-lg">
          <p className="text-xs font-semibold text-[#D4AF37] uppercase tracking-wider">
            Sheria ya Usalama / Safety Rule
          </p>
          <p className="text-xs text-zinc-100 leading-relaxed">
            Mkutano wa kwanza lazima uwe <strong>Hotel / Lodge</strong> mliyokubaliana, au <strong>Ofisi ya mtoa huduma</strong> kama ana ofisi (kwa usalama).
          </p>
          <p className="text-[11px] text-[#ffcc00]/90 leading-relaxed">
            First meeting must be at Hotel / Lodge you agree on, or Provider&apos;s Office if they have an office (for safety).
          </p>
          <p className="text-[11px] text-zinc-300 pt-1 border-t border-[#D4AF37]/25">
            Malipo: Mtaelewana wenyewe kwenye Chat. Hakuna kulipa kwenye App.
          </p>
        </div>

        {/* Role Picker */}
        <div className="w-full space-y-3 pt-1">
          <h2 className="text-base font-semibold text-white">
            Karibu! Wewe ni nani?
          </h2>

          <button
            type="button"
            onClick={() => onChooseRole('client')}
            className="w-full min-h-[66px] px-5 py-3.5 bg-[#0a5c3a] hover:bg-[#0d7349] active:scale-[0.99] text-white rounded-2xl transition flex items-center justify-between gap-3 cursor-pointer text-left shadow-lg"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                <User className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-sm font-bold tracking-wide">MIMI NI MTEJA</p>
                <p className="text-xs text-emerald-100/85 font-normal">
                  Fungua akaunti kwanza · Pata Massage
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0 text-emerald-100" />
          </button>

          <button
            type="button"
            onClick={() => onChooseRole('provider')}
            className="w-full min-h-[66px] px-5 py-3.5 bg-[#D4AF37] hover:bg-[#e1be4e] active:scale-[0.99] text-[#0d0d0d] rounded-2xl transition flex items-center justify-between gap-3 cursor-pointer text-left shadow-lg"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-black/10 flex items-center justify-center shrink-0">
                <HeartHandshake className="w-5 h-5 text-[#0d0d0d]" />
              </div>
              <div>
                <p className="text-sm font-bold tracking-wide">
                  MIMI NI MTOA HUDUMA / FUNDI
                </p>
                <p className="text-xs text-[#0d0d0d]/80 font-normal">
                  Natoa Huduma ya Massage
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0 text-[#0d0d0d]" />
          </button>

          <button
            type="button"
            onClick={() => onChooseRole('admin')}
            className="w-full min-h-[66px] px-5 py-3.5 bg-[#1b1b1b] hover:bg-[#242424] active:scale-[0.99] border-2 border-red-600/85 text-white rounded-2xl transition flex items-center justify-between gap-3 cursor-pointer text-left shadow-lg"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-red-600/20 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <p className="text-sm font-bold tracking-wide">
                  MIMI NI ADMIN / MMILIKI
                </p>
                <p className="text-xs text-zinc-400 font-normal">
                  Inalindwa kwa Password ya Admin
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0 text-red-400" />
          </button>
        </div>

        {/* Install & Share Actions */}
        <div className="w-full flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <PWAInstallButton variant="compact" label="Sakinisha App" />
          <ShareAppButton variant="compact" label="Shiriki App" />
        </div>
      </div>
    </div>
  );
};
