import React, { useState } from 'react';
import { CITIES, HERO_SPA_IMAGE } from '../data/therapists';
import { normalizeTanzaniaPhone } from '../firebase';
import { UserProfile } from '../types/massacare';
import { AlertCircle, CheckCircle2, LogOut, ShieldCheck } from 'lucide-react';
import { BackButton } from './BackButton';

interface CompleteProfileScreenProps {
  profile: UserProfile;
  roleLabel: string;
  onComplete: (updates: { name: string; phone: string; city: string }) => Promise<void>;
  onBack: () => void;
  onLogout: () => void;
}

export const CompleteProfileScreen: React.FC<CompleteProfileScreenProps> = ({
  profile,
  roleLabel,
  onComplete,
  onBack,
  onLogout,
}) => {
  const [name, setName] = useState(profile.name === 'Mteja' ? '' : profile.name);
  const [phone, setPhone] = useState(profile.phone || '');
  const [city, setCity] = useState(profile.city || 'Dar es Salaam');
  const [acceptedSafety, setAcceptedSafety] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Tafadhali andika jina lako kamili.');
      return;
    }
    const normalizedPhone = normalizeTanzaniaPhone(phone);
    if (!normalizedPhone) {
      setError('Weka namba sahihi ya simu ya Tanzania (mfano: 0712345678 au +255712345678).');
      return;
    }
    if (!acceptedSafety) {
      setError('Tafadhali kubali Sheria za Usalama za MassaCare Tz kuendelea.');
      return;
    }
    setSaving(true);
    try {
      await onComplete({
        name: name.trim().slice(0, 60),
        phone: normalizedPhone,
        city,
      });
    } catch {
      setError('Imeshindikana kuhifadhi akaunti yako. Jaribu tena.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#0d0d0d] text-zinc-100 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      <img
        src={HERO_SPA_IMAGE}
        alt="MassaCare Tz"
        referrerPolicy="no-referrer"
        className="fixed inset-0 h-full w-full object-cover opacity-20 pointer-events-none"
      />
      <div className="fixed inset-0 bg-gradient-to-b from-[#0a5c3a]/25 via-[#0d0d0d]/85 to-[#0d0d0d] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md bg-[#141414]/95 border border-[#D4AF37]/40 rounded-2xl p-6 sm:p-7 shadow-2xl space-y-4 my-6">
        <BackButton onClick={onBack} label="Rudi Nyuma" />

        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D4AF37]">
            Kamilisha Akaunti · {roleLabel}
          </p>
          <h1 className="font-serif-brand text-3xl font-semibold text-white">
            Karibu MassaCare <span className="text-[#D4AF37]">Tz</span>
          </h1>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Kwa usalama wa kila mtumiaji, lazima ukamilishe taarifa za akaunti yako kwanza kabla ya kutumia huduma.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label className="block text-xs text-zinc-300">Jina kamili</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Mfano: Neema Joseph"
              maxLength={60}
              className="w-full min-h-[46px] px-3.5 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs text-zinc-300">Namba ya simu (Tanzania)</label>
            <input
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0712 345 678 au +255712345678"
              className="w-full min-h-[46px] px-3.5 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white font-mono-num placeholder:text-zinc-500"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs text-zinc-300">Mji wako</label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full min-h-[46px] px-3.5 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-zinc-300 bg-[#1a1a1a] border border-zinc-800 rounded-xl p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedSafety}
              onChange={(e) => setAcceptedSafety(e.target.checked)}
              className="mt-0.5 accent-[#D4AF37] w-4 h-4 shrink-0"
            />
            <span className="leading-relaxed">
              Nakubali Sheria za Usalama: Mkutano wa kwanza ni Hotel / Lodge au ofisi rasmi, na sitashiriki namba binafsi au PIN kwenye chat.
            </span>
          </label>

          {error && (
            <div className="text-xs text-amber-200 bg-amber-950/55 border border-amber-500/45 rounded-xl p-3 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-60 text-[#0d0d0d] font-bold text-sm rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{saving ? 'Inahifadhi...' : 'Kamilisha Usajili & Endelea'}</span>
          </button>
        </form>

        <div className="flex items-center justify-between pt-1 text-[11px] text-zinc-500">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
            Akaunti imelindwa
          </span>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1 text-zinc-400 hover:text-red-300 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Ondoka</span>
          </button>
        </div>
      </div>
    </div>
  );
};
