import React, { useState } from 'react';
import { CITIES, HERO_SPA_IMAGE } from '../data/therapists';
import {
  FIREBASE_PROJECT_ID,
  loginWithEmail,
  loginWithGoogle,
  loginWithPhone,
  normalizeTanzaniaPhone,
  registerWithEmail,
  registerWithPhone,
} from '../firebase';
import { AppRole } from '../types/massacare';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { BackButton } from './BackButton';

export interface PendingSignupMeta {
  name?: string;
  phone?: string;
  city?: string;
  role: 'client' | 'therapist';
}

interface MassaCareAuthProps {
  selectedRole: AppRole;
  onPendingSignup?: (meta: PendingSignupMeta) => void;
  onBack?: () => void;
}

const ROLE_META: Record<
  AppRole,
  { badge: string; subtitle: string; accent: string }
> = {
  client: {
    badge: 'Mteja · Akaunti Lazima',
    subtitle:
      'Fungua akaunti kwanza (kwa namba ya simu, barua pepe, au Google) ili kuona wataalamu, kuchati, na kuweka booking.',
    accent: 'text-emerald-400',
  },
  provider: {
    badge: 'Mtoa Huduma / Fundi · Binafsi',
    subtitle:
      'Ingia kwa Email na Password yako pekee (mfano: eva@massacare.co.tz) kuona booking, wateja, chat, na mapato yako binafsi.',
    accent: 'text-[#D4AF37]',
  },
  admin: {
    badge: 'Admin / Mmiliki',
    subtitle: 'Sehemu hii inalindwa kwa password ya Admin na akaunti ya mmiliki.',
    accent: 'text-red-400',
  },
};

export const MassaCareAuth: React.FC<MassaCareAuthProps> = ({
  selectedRole,
  onPendingSignup,
  onBack,
}) => {
  const isProviderAuth = selectedRole === 'provider';
  const [authMethod, setAuthMethod] = useState<'phone' | 'email'>(
    isProviderAuth ? 'email' : 'phone'
  );
  const [mode, setMode] = useState<'login' | 'register'>(
    isProviderAuth ? 'login' : 'register'
  );
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('Dar es Salaam');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedSafety, setAcceptedSafety] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsConsoleEnable, setNeedsConsoleEnable] = useState(false);

  const meta = ROLE_META[selectedRole];
  const firestoreRole: 'client' | 'therapist' =
    selectedRole === 'provider' ? 'therapist' : 'client';

  const mapAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('INVALID_TZ_PHONE')) {
      return 'Weka namba sahihi ya Tanzania (mfano: 0712345678 au +255712345678).';
    }
    if (msg.includes('auth/operation-not-allowed')) {
      setNeedsConsoleEnable(true);
      return 'Njia ya Namba ya Simu / Barua Pepe haijawashwa bado kwenye Firebase Console.';
    }
    if (
      msg.includes('auth/invalid-credential') ||
      msg.includes('auth/wrong-password') ||
      msg.includes('auth/user-not-found')
    ) {
      return 'Namba ya simu / barua pepe au neno la siri si sahihi.';
    }
    if (msg.includes('auth/email-already-in-use')) {
      return authMethod === 'phone'
        ? 'Namba hii ya simu tayari imesajiliwa. Badili kwenda "Ingia".'
        : 'Barua pepe hii tayari imesajiliwa. Badili kwenda "Ingia".';
    }
    if (msg.includes('auth/weak-password')) {
      return 'Neno la siri lazima liwe na angalau herufi 6.';
    }
    if (msg.includes('auth/invalid-email')) {
      return 'Tafadhali weka barua pepe sahihi.';
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return 'Dirisha la kuingia na Google lilifungwa kabla ya kukamilika.';
    }
    if (msg.includes('auth/unauthorized-domain')) {
      return 'Domain hii haijaongezwa kwenye Firebase Auth Authorized Domains.';
    }
    return 'Imeshindikana kukamilisha ombi lako kwa sasa. Tafadhali jaribu tena.';
  };

  const handleGoogle = async () => {
    setError(null);
    setNeedsConsoleEnable(false);
    setLoading(true);
    try {
      onPendingSignup?.({
        city,
        role: firestoreRole,
      });
      await loginWithGoogle();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNeedsConsoleEnable(false);

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Tafadhali andika jina lako kamili.');
        return;
      }
      if (!acceptedSafety) {
        setError('Tafadhali kubali Sheria za Usalama za MassaCare Tz ili kufungua akaunti.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Maneno ya siri hayafanani. Hakikisha umeandika sawa pande zote mbili.');
        return;
      }
    }

    if (password.length < 6) {
      setError('Neno la siri lazima liwe na angalau herufi 6.');
      return;
    }

    let normalizedPhone: string | null = null;
    if (authMethod === 'phone') {
      normalizedPhone = normalizeTanzaniaPhone(phone);
      if (!normalizedPhone) {
        setError('Weka namba sahihi ya Tanzania (mfano: 0712345678 au +255712345678).');
        return;
      }
    } else if (!email.trim()) {
      setError('Tafadhali jaza barua pepe yako.');
      return;
    } else if (mode === 'register') {
      normalizedPhone = normalizeTanzaniaPhone(phone);
      if (!normalizedPhone) {
        setError('Weka pia namba sahihi ya simu ya Tanzania (mfano: 0712345678).');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        onPendingSignup?.({
          name: name.trim().slice(0, 60),
          phone: normalizedPhone || '',
          city,
          role: firestoreRole,
        });
      }

      if (authMethod === 'phone') {
        if (mode === 'login') {
          await loginWithPhone(phone, password);
        } else {
          await registerWithPhone(name, phone, password);
        }
      } else {
        if (mode === 'login') {
          await loginWithEmail(email, password);
        } else {
          await registerWithEmail(name, email, password);
        }
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#0d0d0d] text-zinc-100 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      <img
        src={HERO_SPA_IMAGE}
        alt="MassaCare Tz studio background"
        referrerPolicy="no-referrer"
        className="fixed inset-0 h-full w-full object-cover opacity-20 pointer-events-none"
      />
      <div className="fixed inset-0 bg-gradient-to-b from-[#0a5c3a]/25 via-[#0d0d0d]/85 to-[#0d0d0d] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md bg-[#141414]/95 border border-[#D4AF37]/35 rounded-2xl p-6 sm:p-7 shadow-2xl space-y-4 my-6">
        {onBack && (
          <BackButton onClick={onBack} label="Rudi Nyuma" />
        )}

        <div className="space-y-1">
          <p className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${meta.accent}`}>
            {meta.badge}
          </p>
          <h1 className="font-serif-brand text-3xl sm:text-4xl font-semibold text-white">
            MassaCare <span className="text-[#D4AF37]">Tz</span>
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">{meta.subtitle}</p>
        </div>

        {/* Mode toggle: Register vs Login */}
        <div className="grid grid-cols-2 border-b border-zinc-800">
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`min-h-[42px] text-sm font-semibold transition border-b-2 cursor-pointer ${
              mode === 'register'
                ? 'border-[#D4AF37] text-[#D4AF37]'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Fungua Akaunti
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`min-h-[42px] text-sm font-semibold transition border-b-2 cursor-pointer ${
              mode === 'login'
                ? 'border-[#D4AF37] text-[#D4AF37]'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Ingia
          </button>
        </div>

        {/* Auth Method Toggle: Phone Number vs Email (hidden for providers — Email + Password only) */}
        {!isProviderAuth && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setAuthMethod('phone');
                setError(null);
              }}
              className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                authMethod === 'phone'
                  ? 'bg-[#0a5c3a] border-[#D4AF37] text-white'
                  : 'bg-[#1a1a1a] border-zinc-700 text-zinc-300 hover:border-zinc-500'
              }`}
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Namba ya Simu</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMethod('email');
                setError(null);
              }}
              className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                authMethod === 'email'
                  ? 'bg-[#0a5c3a] border-[#D4AF37] text-white'
                  : 'bg-[#1a1a1a] border-zinc-700 text-zinc-300 hover:border-zinc-500'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Barua Pepe</span>
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <div className="space-y-1">
              <label className="block text-xs text-zinc-300">Jina kamili</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mfano: Baraka Juma"
                className="w-full min-h-[46px] px-3.5 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500"
                maxLength={60}
              />
            </div>
          )}

          {authMethod === 'email' && (
            <div className="space-y-1">
              <label className="block text-xs text-zinc-300">Barua pepe</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isProviderAuth ? 'eva@massacare.co.tz' : 'jina@mfano.co.tz'}
                autoComplete="email"
                className="w-full min-h-[46px] px-3.5 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500"
              />
            </div>
          )}

          {(authMethod === 'phone' || mode === 'register') && (
            <div className="space-y-1">
              <label className="block text-xs text-zinc-300">
                Namba ya simu (Tanzania)
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0712 345 678 au +255712345678"
                className="w-full min-h-[46px] px-3.5 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white font-mono-num placeholder:text-zinc-500"
              />
            </div>
          )}

          {mode === 'register' && (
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
          )}

          <div className="space-y-1">
            <label className="block text-xs text-zinc-300">Neno la siri</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Angalau herufi 6"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="w-full min-h-[46px] pl-3.5 pr-11 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                aria-label={showPassword ? 'Ficha neno la siri' : 'Onyesha neno la siri'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <>
              <div className="space-y-1">
                <label className="block text-xs text-zinc-300">Thibitisha neno la siri</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Andika tena neno la siri"
                  autoComplete="new-password"
                  className="w-full min-h-[46px] px-3.5 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500"
                />
              </div>

              <label className="flex items-start gap-2.5 text-[11px] text-zinc-300 bg-[#1a1a1a] border border-zinc-800 rounded-xl p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedSafety}
                  onChange={(e) => setAcceptedSafety(e.target.checked)}
                  className="mt-0.5 accent-[#D4AF37] w-4 h-4 shrink-0"
                />
                <span className="leading-relaxed">
                  Nakubali Sheria za Usalama za MassaCare Tz: Mkutano wa kwanza uwe Hotel / Lodge au ofisi rasmi, na sitashiriki namba binafsi au PIN kwenye chat.
                </span>
              </label>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-60 text-[#0d0d0d] font-semibold text-sm rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {mode === 'register' ? (
              <UserPlus className="w-4 h-4" />
            ) : (
              <Lock className="w-4 h-4" />
            )}
            <span>
              {loading
                ? 'Subiri kidogo...'
                : mode === 'login'
                  ? authMethod === 'phone'
                    ? 'Ingia kwa Namba ya Simu'
                    : 'Ingia kwa Barua Pepe'
                  : authMethod === 'phone'
                    ? 'Fungua Akaunti kwa Simu'
                    : 'Fungua Akaunti kwa Email'}
            </span>
          </button>
        </form>

        {!isProviderAuth && (
          <>
            <div className="flex items-center gap-3 text-[11px] uppercase tracking-widest text-zinc-500">
              <div className="h-px flex-1 bg-zinc-800" />
              <span>au tumia Google</span>
              <div className="h-px flex-1 bg-zinc-800" />
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={loading}
              className="w-full min-h-[48px] disabled:opacity-60 font-semibold text-sm rounded-xl transition flex items-center justify-center gap-2.5 cursor-pointer bg-[#1c1c1c] hover:bg-[#262626] border border-zinc-700 text-white"
            >
              <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
              <span>Endelea na Google</span>
            </button>
          </>
        )}

        {error && (
          <div className="space-y-2 text-xs text-amber-200 bg-amber-950/55 border border-amber-500/45 rounded-xl p-3.5">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span className="font-semibold">{error}</span>
            </div>
            {needsConsoleEnable && (
              <p className="text-[11px] text-amber-100/90 leading-relaxed pl-6">
                Ili kuwasha usajili wa <strong>Namba ya Simu</strong> na <strong>Barua Pepe</strong>:
                fungua <strong>Firebase Console</strong> → Project{' '}
                <code className="text-[#D4AF37]">{FIREBASE_PROJECT_ID}</code> →{' '}
                <strong>Authentication → Sign-in method → Email/Password → Enable</strong>.
                Ukishaiwasha, usajili wa Namba ya Simu utafanya kazi mara moja.
              </p>
            )}
          </div>
        )}

        <p className="text-[11px] text-center text-zinc-500 leading-relaxed">
          Data yako inalindwa kwa usimbaji wa Firebase Auth na sheria kali za Firestore.
        </p>
      </div>
    </div>
  );
};
