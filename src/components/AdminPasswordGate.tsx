import React, { useState } from 'react';
import { HERO_SPA_IMAGE } from '../data/therapists';
import {
  createLocalAdminSessionToken,
  isCustomLocalAdminPasscodeSet,
  verifyLocalAdminPasscode,
} from '../utils/adminPasscode';
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
} from 'lucide-react';
import { BackButton } from './BackButton';

interface AdminPasswordGateProps {
  onBack: () => void;
  onUnlocked: (token: string, source: 'env' | 'setup') => void;
}

const MAX_ATTEMPTS = 5;
const COOLDOWN_MS = 30_000;

export const AdminPasswordGate: React.FC<AdminPasswordGateProps> = ({
  onBack,
  onUnlocked,
}) => {
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [attempts, setAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasCustomPasscode = isCustomLocalAdminPasscodeSet();

  const handleVerifyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const now = Date.now();
    if (lockedUntil > now) {
      const secs = Math.ceil((lockedUntil - now) / 1000);
      setError(`Umejaribu vibaya mara nyingi. Subiri sekunde ${secs} ujaribu tena.`);
      return;
    }

    if (!password.trim()) {
      setError('Tafadhali weka password ya Admin.');
      return;
    }

    setSubmitting(true);
    try {
      const valid = await verifyLocalAdminPasscode(password);
      if (!valid) {
        const nextAttempts = attempts + 1;
        if (nextAttempts >= MAX_ATTEMPTS) {
          setAttempts(0);
          setLockedUntil(Date.now() + COOLDOWN_MS);
          setError('Password si sahihi mara 5. Subiri sekunde 30 kisha jaribu tena.');
        } else {
          setAttempts(nextAttempts);
          setError(
            `Password ya Admin si sahihi. Majaribio yaliyobaki: ${
              MAX_ATTEMPTS - nextAttempts
            }.`
          );
        }
        return;
      }

      const token = createLocalAdminSessionToken();
      setAttempts(0);
      setLockedUntil(0);
      setPassword('');
      onUnlocked(token, 'setup');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#0d0d0d] text-zinc-100 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      <img
        src={HERO_SPA_IMAGE}
        alt="MassaCare Tz admin background"
        referrerPolicy="no-referrer"
        className="fixed inset-0 h-full w-full object-cover opacity-15 pointer-events-none"
      />
      <div className="fixed inset-0 bg-gradient-to-b from-red-950/35 via-[#0d0d0d]/92 to-[#0d0d0d] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md bg-[#141414]/95 border border-red-600/60 rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5 my-6">
        <BackButton onClick={onBack} label="Rudi Nyuma" />

        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-red-400">
            <Lock className="w-3.5 h-3.5" />
            <span>Sehemu Iliyofungwa · Admin / Mmiliki</span>
          </div>
          <h1 className="font-serif-brand text-3xl font-semibold text-white">
            MassaCare <span className="text-[#D4AF37]">Tz</span> Admin
          </h1>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Ingiza Password ya Admin ili kufungua Dashibodi moja kwa moja.
          </p>
        </div>

        <form onSubmit={handleVerifyPassword} className="space-y-3.5">
          <div className="space-y-1">
            <label className="block text-xs text-zinc-300">Password ya Admin</label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ingiza password ya Admin"
                autoComplete="current-password"
                autoFocus
                className="w-full min-h-[46px] pl-3.5 pr-11 bg-[#1a1a1a] border border-zinc-700 focus:border-red-500 focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500"
              />
              <button
                type="button"
                onClick={() => setShowPass((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                aria-label={showPass ? 'Ficha password' : 'Onyesha password'}
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {!hasCustomPasscode && (
              <p className="text-[11px] text-zinc-500 pt-0.5">
                Badili password ya mwanzo mara moja ukiingia kwenye <strong>Dharura / Settings</strong>.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white font-bold text-sm rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            <span>{submitting ? 'Inahakiki...' : 'Fungua Dashibodi ya Admin'}</span>
          </button>
        </form>

        {error && (
          <div className="text-xs text-amber-200 bg-amber-950/55 border border-amber-500/45 rounded-xl p-3 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </div>
  );
};
