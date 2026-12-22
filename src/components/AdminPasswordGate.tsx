import React, { useEffect, useState } from 'react';
import { HERO_SPA_IMAGE } from '../data/therapists';
import { loginWithGoogle, logoutFirebase } from '../firebase';
import { ADMIN_EMAIL } from '../types/massacare';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { BackButton } from './BackButton';

interface AdminPasswordGateProps {
  hasAuthUser: boolean;
  userEmail: string;
  isAuthorizedAdmin: boolean;
  onBack: () => void;
  onUnlocked: (token: string, source: 'env' | 'setup') => void;
}

type LockSource = 'env' | 'setup' | 'none';

export const AdminPasswordGate: React.FC<AdminPasswordGateProps> = ({
  hasAuthUser,
  userEmail,
  isAuthorizedAdmin,
  onBack,
  onUnlocked,
}) => {
  const [checking, setChecking] = useState(true);
  const [configured, setConfigured] = useState<boolean>(true);
  const [lockSource, setLockSource] = useState<LockSource>('none');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [passwordVerified, setPasswordVerified] = useState(false);
  const [verifiedToken, setVerifiedToken] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      setChecking(true);
      try {
        const res = await fetch('/api/admin/status');
        const data = (await res.json()) as {
          ok?: boolean;
          configured?: boolean;
          source?: LockSource;
        };
        if (!active) return;
        setConfigured(Boolean(data.configured));
        setLockSource(data.source || 'none');
      } catch {
        if (!active) return;
        setError('Imeshindikana kuwasiliana na server. Jaribu tena.');
      } finally {
        if (active) setChecking(false);
      }
    };
    void checkStatus();
    return () => {
      active = false;
    };
  }, []);

  // Once both server password token AND verified owner Firebase session are ready, enter Admin
  useEffect(() => {
    if (passwordVerified && verifiedToken && isAuthorizedAdmin) {
      onUnlocked(verifiedToken, lockSource === 'env' ? 'env' : 'setup');
    }
  }, [passwordVerified, verifiedToken, isAuthorizedAdmin, lockSource, onUnlocked]);

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/popup-closed-by-user')) {
        setError('Dirisha la Google lilifungwa kabla ya kukamilika.');
      } else {
        setError('Imeshindikana kuthibitisha akaunti ya Google. Jaribu tena.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!isAuthorizedAdmin) {
      setError(`Tafadhali ingia kwanza na akaunti ya mmiliki (${ADMIN_EMAIL}).`);
      return;
    }
    if (password.trim().length < 8) {
      setError('Password ya Admin lazima iwe na angalau herufi 8.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password hazifanani. Hakikisha umeandika sawa pande zote mbili.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: password.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        source?: LockSource;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        if (res.status === 409) {
          setConfigured(true);
        }
        setError(data.error || 'Imeshindikana kuweka password ya Admin.');
        return;
      }
      setConfigured(true);
      setLockSource(data.source || 'setup');
      setPassword('');
      setConfirmPassword('');
      setVerifiedToken(data.token);
      setPasswordVerified(true);
      setInfo('Password ya Admin imefungwa salama! Sasa sehemu ya Admin itadai password kila mara.');
    } catch {
      setError('Tatizo la mtandao. Tafadhali jaribu tena.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!password) {
      setError('Tafadhali weka password ya Admin.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        needsSetup?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        if (data.needsSetup) {
          setConfigured(false);
        }
        setError(data.error || 'Password ya Admin si sahihi.');
        return;
      }
      setPassword('');
      setVerifiedToken(data.token);
      setPasswordVerified(true);
      if (isAuthorizedAdmin) {
        onUnlocked(data.token, lockSource === 'env' ? 'env' : 'setup');
      } else {
        setInfo('Password ni sahihi! Hatua ya mwisho: thibitisha akaunti yako ya mmiliki na Google.');
      }
    } catch {
      setError('Tatizo la mtandao. Tafadhali jaribu tena.');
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
            {checking
              ? 'Inakagua hali ya usalama wa Admin...'
              : !configured
                ? 'Hii ni mara ya kwanza: sajili Password imara ya Admin. Baada ya hapo, hakuna mtu atakayeweza kuingia bila password hii.'
                : passwordVerified
                  ? `Password imethibitishwa. Ingia na akaunti ya mmiliki (${ADMIN_EMAIL}) kufungua database.`
                  : 'Ingiza Password ya Admin ili kuendelea. Sehemu hii inadai password kila mara mtu anapobonyeza.'}
          </p>
        </div>

        {checking ? (
          <div className="py-8 text-center text-sm text-zinc-400">
            Inapakia mfumo wa usalama...
          </div>
        ) : passwordVerified && !isAuthorizedAdmin ? (
          <div className="space-y-4">
            <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              <div>
                <p className="font-semibold">Password ya Admin ni sahihi</p>
                <p className="text-emerald-100/80 mt-0.5">
                  Sasa thibitisha akaunti ya mmiliki <strong>{ADMIN_EMAIL}</strong> kupitia Google ili Firestore iruhusu kuona data zote.
                </p>
              </div>
            </div>

            {hasAuthUser && !isAuthorizedAdmin && (
              <div className="bg-amber-950/50 border border-amber-500/40 rounded-xl p-3 text-xs text-amber-200">
                Akaunti ya sasa ni <strong>{userEmail || 'haijathibitishwa'}</strong>. Ondoka kisha ingia na <strong>{ADMIN_EMAIL}</strong>.
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={submitting}
              className="w-full min-h-[48px] bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-60 text-[#0d0d0d] font-bold text-sm rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Thibitisha na Google ({ADMIN_EMAIL})</span>
            </button>

            {hasAuthUser && (
              <button
                type="button"
                onClick={() => void logoutFirebase()}
                className="w-full min-h-[44px] border border-zinc-700 hover:border-red-500/50 text-zinc-300 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Ondoka kwenye akaunti hii kwanza</span>
              </button>
            )}
          </div>
        ) : !configured ? (
          // First-run Admin Password Setup (only allowed for verified owner)
          !isAuthorizedAdmin ? (
            <div className="space-y-4">
              <div className="bg-amber-950/45 border border-[#D4AF37]/45 rounded-xl p-3.5 text-xs text-amber-100 leading-relaxed space-y-1.5">
                <p className="font-semibold text-[#D4AF37]">Hatua ya 1: Thibitisha kuwa wewe ni Mmiliki</p>
                <p>
                  Kabla ya kuweka Password ya Admin kwa mara ya kwanza, ingia na akaunti rasmi ya mmiliki: <strong>{ADMIN_EMAIL}</strong>.
                </p>
                {hasAuthUser && (
                  <p className="text-red-300">
                    Akaunti ya sasa ({userEmail || 'haijathibitishwa'}) haina ruhusa ya mmiliki.
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={submitting}
                className="w-full min-h-[48px] bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-60 text-[#0d0d0d] font-bold text-sm rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Ingia na Google kama Mmiliki</span>
              </button>

              {hasAuthUser && (
                <button
                  type="button"
                  onClick={() => void logoutFirebase()}
                  className="w-full min-h-[44px] border border-zinc-700 text-zinc-300 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Badili Akaunti</span>
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleSetupPassword} className="space-y-3.5">
              <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-3 text-xs text-emerald-200 flex items-start gap-2">
                <KeyRound className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                <span>
                  Hatua ya 2: Weka Password ya Admin (angalau herufi 8). Ikishasajiliwa, itahifadhiwa kwa usimbaji wa server (`scrypt`) na kufungwa moja kwa moja.
                </span>
              </div>

              <div className="space-y-1">
                <label className="block text-xs text-zinc-300">Password mpya ya Admin</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Angalau herufi 8"
                    autoComplete="new-password"
                    className="w-full min-h-[46px] pl-3.5 pr-11 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500"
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
              </div>

              <div className="space-y-1">
                <label className="block text-xs text-zinc-300">Thibitisha Password ya Admin</label>
                <input
                  type={showPass ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Andika tena password ile ile"
                  autoComplete="new-password"
                  className="w-full min-h-[46px] px-3.5 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-60 text-[#0d0d0d] font-bold text-sm rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>{submitting ? 'Inafunga Admin...' : 'Hifadhi & Funga Sehemu ya Admin'}</span>
              </button>
            </form>
          )
        ) : (
          // Standard Admin Password Gate (demanded every single time)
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
        )}

        {info && (
          <div className="text-xs text-emerald-200 bg-emerald-950/50 border border-emerald-500/40 rounded-xl p-3 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
            <span>{info}</span>
          </div>
        )}

        {error && (
          <div className="text-xs text-amber-200 bg-amber-950/55 border border-amber-500/45 rounded-xl p-3 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <span>{error}</span>
          </div>
        )}

        <p className="text-[11px] text-center text-zinc-500 leading-relaxed">
          Sehemu ya Admin inalindwa kwa tabaka 2: Password iliyosimbwa kwenye server na akaunti ya mmiliki iliyothibitishwa.
        </p>
      </div>
    </div>
  );
};
