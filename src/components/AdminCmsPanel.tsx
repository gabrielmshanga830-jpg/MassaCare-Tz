import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Megaphone,
  RotateCcw,
  Save,
  Smartphone,
  Store,
  Globe,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { AppConfig, DEFAULT_APP_CONFIG } from '../types/massacare';
import { saveAppConfig } from '../firebase';
import { THERAPISTS } from '../data/therapists';
import { ShareAppContent } from './ShareAppModal';
import { PWAInstallButton } from './PWAInstallButton';

interface AdminCmsPanelProps {
  mode: 'cms' | 'publish';
  appConfig: AppConfig;
  onSaved: (next: AppConfig) => void;
  onNotify: (msg: string) => void;
}

export const AdminCmsPanel: React.FC<AdminCmsPanelProps> = ({
  mode,
  appConfig,
  onSaved,
  onNotify,
}) => {
  const [draft, setDraft] = useState<AppConfig>(appConfig);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(appConfig);
  }, [appConfig]);

  const hiddenSet = new Set(
    draft.hiddenFeaturedIds
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const toggleFeaturedHidden = (id: string) => {
    const nextSet = new Set(hiddenSet);
    if (nextSet.has(id)) {
      nextSet.delete(id);
    } else {
      nextSet.add(id);
    }
    setDraft((prev) => ({
      ...prev,
      hiddenFeaturedIds: Array.from(nextSet).join(', '),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveAppConfig(draft);
      onSaved({ ...draft, updatedAtMs: Date.now() });
      onNotify('Mabadiliko ya App yamehifadhiwa na yako LIVE kwa watumiaji wote!');
    } catch {
      onNotify('Imeshindikana kuhifadhi mipangilio. Hakikisha uko kama Admin.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setDraft(DEFAULT_APP_CONFIG);
    onNotify('Maudhui yamerudishwa kwenye chaguo-msingi. Bonyeza Hifadhi ili kutekeleza.');
  };

  if (mode === 'publish') {
    const liveUrl =
      typeof window !== 'undefined' ? window.location.origin : '';

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Share & QR Card */}
          <div className="bg-[#1a1a1a] border border-[#D4AF37]/35 rounded-2xl p-5 space-y-4">
            <div className="space-y-1">
              <h2 className="font-serif-brand text-2xl font-semibold text-white">
                Mtumie Mtu App Hii
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Unaweza kutuma link ya MassaCare Tz kwa WhatsApp, SMS, au kumwonyesha QR code hii ili afungue na kuiweka moja kwa moja kwenye simu yake.
              </p>
            </div>
            <ShareAppContent shareUrl={liveUrl} />
          </div>

          {/* Direct Install + PWA Checklist */}
          <div className="space-y-4">
            <div className="bg-[#1a1a1a] border border-emerald-600/35 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-600/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Sakinisha Kama App (Android &amp; iPhone)
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Inafunguka skrini nzima na icon ya MassaCare Tz
                  </p>
                </div>
              </div>
              <PWAInstallButton
                variant="card"
                label="Sakinisha MassaCare Tz kwenye Kifaa Hiki"
              />
            </div>

            <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#D4AF37]">
                <ShieldCheck className="w-4 h-4" />
                <span>Hali ya Utayari wa Play Store (PWA)</span>
              </div>
              <ul className="space-y-2 text-xs text-zinc-200">
                {[
                  'Web App Manifest kamili (jina: MassaCare Tz, standalone)',
                  'Icons za 192×192, 512×512 & Maskable kwa Android',
                  'Icon ya iPhone (apple-touch-icon.png 180×180)',
                  'Service Worker kwa kasi na matumizi ya offline',
                  'Inatumia HTTPS salama (tayari kwa PWABuilder)',
                  'Faili la kielelezo la assetlinks.json lipo tayari',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Google Play Store Step-by-Step Guide */}
        <div className="bg-[#161510] border border-[#D4AF37]/45 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 text-[#D4AF37] flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif-brand text-2xl font-semibold text-white">
                Hatua za Kuiweka Google Play Store
              </h2>
              <p className="text-xs text-zinc-400">
                App hii imejengwa kama PWA tayari — huna haja ya kuandika upya ili iingie Play Store.
              </p>
            </div>
          </div>

          <ol className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-zinc-200">
            <li className="bg-[#121212] border border-zinc-800 rounded-xl p-3.5 space-y-1">
              <p className="font-bold text-[#D4AF37]">1. Publish App Kwanza</p>
              <p className="text-zinc-300 leading-relaxed">
                Bonyeza kitufe cha <strong>Publish</strong> ili upate link rasmi ya umma (HTTPS) ya MassaCare Tz.
              </p>
            </li>
            <li className="bg-[#121212] border border-zinc-800 rounded-xl p-3.5 space-y-1">
              <p className="font-bold text-[#D4AF37]">2. Fungua PWABuilder.com</p>
              <p className="text-zinc-300 leading-relaxed">
                Bandika link yako rasmi kwenye{' '}
                <a
                  href="https://www.pwabuilder.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#ffcc00] underline inline-flex items-center gap-0.5"
                >
                  PWABuilder.com <ExternalLink className="w-3 h-3" />
                </a>{' '}
                kisha chagua <strong>Package for Store → Android</strong>.
              </p>
            </li>
            <li className="bg-[#121212] border border-zinc-800 rounded-xl p-3.5 space-y-1">
              <p className="font-bold text-[#D4AF37]">3. Pakua Faili la .AAB &amp; Keystore</p>
              <p className="text-zinc-300 leading-relaxed">
                PWABuilder itatengeneza faili la <code>.aab</code> la kupakia Play Store pamoja na <code>assetlinks.json</code> (ya kuweka kwenye <code>/.well-known/assetlinks.json</code> ili kuondoa bar ya kivinjari).
              </p>
            </li>
            <li className="bg-[#121212] border border-zinc-800 rounded-xl p-3.5 space-y-1">
              <p className="font-bold text-[#D4AF37]">4. Pakia kwenye Google Play Console</p>
              <p className="text-zinc-300 leading-relaxed">
                Fungua akaunti ya msanidi programu kwenye{' '}
                <a
                  href="https://play.google.com/console"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#ffcc00] underline inline-flex items-center gap-0.5"
                >
                  Google Play Console <ExternalLink className="w-3 h-3" />
                </a>{' '}
                ($25 mara moja), tengeneza app mpya, pakia faili la <code>.aab</code>, picha za skrini na maelezo ya faragha.
              </p>
            </li>
          </ol>

          <div className="flex items-start gap-2 rounded-xl bg-[#0f1712] border border-emerald-700/35 p-3 text-[11px] text-emerald-200">
            <Globe className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
            <p className="leading-relaxed">
              Faida kubwa: ukisha-publish Play Store, kila mara utakapohariri maandishi, picha au wataalamu kwenye <strong>Admin → Hariri App</strong>, mabadiliko yataonekana moja kwa moja ndani ya App ya Play Store bila kulazimika kupakia toleo jipya!
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-brand text-2xl font-semibold text-white">
            Hariri Maudhui ya App (Live CMS)
          </h2>
          <p className="text-xs text-zinc-400">
            Badili maneno, tangazo, namba ya dharura, miji, au ficha/rudisha wataalamu hata baada ya ku-publish.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="px-3 min-h-[38px] bg-[#1a1a1a] hover:bg-[#242424] border border-zinc-700 text-zinc-300 text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Rudisha Chaguo-msingi</span>
        </button>
      </div>

      {/* Live Announcement Banner */}
      <div className="bg-[#1a1a1a] border border-[#D4AF37]/40 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#D4AF37]">
            <Megaphone className="w-4 h-4" />
            <span>Tangazo la Dharura / Ofa (Juu ya App)</span>
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.announcementActive}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  announcementActive: e.target.checked,
                }))
              }
              className="w-4 h-4 accent-[#D4AF37]"
            />
            <span>Onyesha kwa watumiaji wote</span>
          </label>
        </div>
        <input
          type="text"
          value={draft.announcement}
          onChange={(e) =>
            setDraft((prev) => ({ ...prev, announcement: e.target.value }))
          }
          maxLength={300}
          placeholder="Mfano: Punguzo la 15% wikendi hii kwa booking za Dar es Salaam!"
          className="w-full min-h-[42px] px-3.5 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
        />
      </div>

      {/* Hero & Texts */}
      <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <h3 className="text-sm font-bold text-white">Maneno ya Ukurasa wa Kwanza (Hero)</h3>
        <div className="grid grid-cols-1 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-zinc-300">Kichwa Kikuu (Hero Title)</label>
            <input
              type="text"
              value={draft.heroTitle}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, heroTitle: e.target.value }))
              }
              maxLength={120}
              className="w-full min-h-[42px] px-3.5 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-zinc-300">Maelezo Madogo (Hero Subtitle)</label>
            <textarea
              value={draft.heroSubtitle}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, heroSubtitle: e.target.value }))
              }
              rows={2}
              maxLength={240}
              className="w-full p-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white resize-none"
            />
          </div>
        </div>
      </div>

      {/* Safety Banner + Admin Emergency Phone + Cities */}
      <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <h3 className="text-sm font-bold text-white">Sheria ya Usalama, Simu ya Admin &amp; Miji</h3>
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs text-zinc-300">Bango la Usalama (Kiswahili)</label>
            <textarea
              value={draft.safetyBannerSw}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, safetyBannerSw: e.target.value }))
              }
              rows={2}
              maxLength={360}
              className="w-full p-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white resize-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-zinc-300">Bango la Usalama (Kiingereza)</label>
            <textarea
              value={draft.safetyBannerEn}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, safetyBannerEn: e.target.value }))
              }
              rows={2}
              maxLength={360}
              className="w-full p-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white resize-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-zinc-300">Namba ya Dharura ya Admin</label>
              <input
                type="text"
                value={draft.adminPhoneDisplay}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    adminPhoneDisplay: e.target.value,
                  }))
                }
                maxLength={30}
                placeholder="+255 712 345 678"
                className="w-full min-h-[42px] px-3.5 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white font-mono-num"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-300">Orodha ya Miji (tenganisha kwa koma)</label>
              <input
                type="text"
                value={draft.citiesText}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, citiesText: e.target.value }))
                }
                maxLength={200}
                placeholder="Dar es Salaam, Arusha, Mwanza, Dodoma, Zanzibar"
                className="w-full min-h-[42px] px-3.5 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Hide / Restore Built-in Featured Therapists */}
      <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-white">
            Ficha / Rudisha Wataalamu wa Mwanzo (Featured)
          </h3>
          <p className="text-xs text-zinc-400">
            Unaweza kumficha mtaalamu yeyote aliyejengwa ndani ya app ili asionekane kwa wateja, au kumrudisha wakati wowote.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {THERAPISTS.map((t) => {
            const isHidden = hiddenSet.has(t.id);
            return (
              <div
                key={t.id}
                className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${
                  isHidden
                    ? 'bg-zinc-900/60 border-zinc-800 opacity-65'
                    : 'bg-[#121212] border-zinc-700/80'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={t.photo}
                    alt={t.name}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover object-top shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{t.name}</p>
                    <p className="text-[10px] text-zinc-400 truncate">{t.city}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleFeaturedHidden(t.id)}
                  className={`px-2.5 min-h-[30px] rounded-lg text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                    isHidden
                      ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                      : 'bg-zinc-800 hover:bg-red-950/70 text-zinc-300 hover:text-red-300'
                  }`}
                >
                  {isHidden ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  <span>{isHidden ? 'Rudisha' : 'Ficha'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-6 min-h-[46px] bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-60 text-[#0d0d0d] text-sm font-bold rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-lg"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Inahifadhi...' : 'Hifadhi & Chapisha Mabadiliko LIVE'}</span>
        </button>
      </div>
    </form>
  );
};
