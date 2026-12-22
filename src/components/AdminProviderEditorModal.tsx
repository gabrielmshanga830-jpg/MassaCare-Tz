import React, { useState, useRef } from 'react';
import {
  Camera,
  Plus,
  Save,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  ProviderApprovalStatus,
  ProviderProfile,
  Specialty,
} from '../types/massacare';
import { adminSaveProviderProfile, uploadProviderPhoto } from '../firebase';
import { compressProviderPhoto } from '../utils/imageCompress';
import {
  EditableServiceRow,
  parseExtraServicesNote,
  serializeExtraServicesNote,
} from '../utils/providerMapper';
import { BackButton } from './BackButton';

const ALL_SPECIALTIES: Specialty[] = [
  'Swedish',
  'Deep Tissue',
  'Hot Stone',
  'Aromatherapy',
  'Sports',
];

interface AdminProviderEditorModalProps {
  initialProfile?: ProviderProfile | null;
  citiesList: string[];
  onClose: () => void;
  onSaved: (saved: ProviderProfile, isNew: boolean) => void;
  onNotify: (msg: string) => void;
}

export const AdminProviderEditorModal: React.FC<AdminProviderEditorModalProps> = ({
  initialProfile,
  citiesList,
  onClose,
  onSaved,
  onNotify,
}) => {
  const isNew = !initialProfile;
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(initialProfile?.name || '');
  const [title, setTitle] = useState(
    initialProfile?.title || 'Mtaalamu wa Tiba ya Mwili'
  );
  const [city, setCity] = useState(
    initialProfile?.city || citiesList[0] || 'Dar es Salaam'
  );
  const [area, setArea] = useState(initialProfile?.area || '');
  const [bio, setBio] = useState(initialProfile?.bio || '');
  const [experienceYears, setExperienceYears] = useState(
    initialProfile?.experienceYears ?? 2
  );
  const [languages, setLanguages] = useState(
    initialProfile?.languages || 'Kiswahili, Kiingereza'
  );
  const [studioAvailable, setStudioAvailable] = useState(
    initialProfile?.studioAvailable ?? true
  );
  const [studioAddress, setStudioAddress] = useState(
    initialProfile?.studioAddress || ''
  );
  const [homeService, setHomeService] = useState(
    initialProfile?.homeService ?? true
  );
  const [specialties, setSpecialties] = useState<Specialty[]>(
    initialProfile?.specialties?.length
      ? initialProfile.specialties
      : ['Swedish']
  );
  const [primaryServiceName, setPrimaryServiceName] = useState(
    initialProfile?.primaryServiceName || 'Swedish Relaxation Massage'
  );
  const [priceFromTsh, setPriceFromTsh] = useState(
    initialProfile?.priceFromTsh || 60000
  );
  const [durationMin, setDurationMin] = useState(
    initialProfile?.durationMin || 60
  );
  const [extraServices, setExtraServices] = useState<EditableServiceRow[]>(
    parseExtraServicesNote(initialProfile?.extraServicesNote || '')
  );
  const [status, setStatus] = useState<ProviderApprovalStatus>(
    initialProfile?.status || 'approved'
  );
  const [verified, setVerified] = useState<boolean>(
    initialProfile ? initialProfile.verified : true
  );
  const [adminNote, setAdminNote] = useState(initialProfile?.adminNote || '');

  const [coverPhoto, setCoverPhoto] = useState(initialProfile?.coverPhoto || '');
  const [pendingFullPhoto, setPendingFullPhoto] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleSpecialty = (spec: Specialty) => {
    setSpecialties((prev) => {
      if (prev.includes(spec)) {
        return prev.length > 1 ? prev.filter((s) => s !== spec) : prev;
      }
      return prev.length < 5 ? [...prev, spec] : prev;
    });
  };

  const handlePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingPhoto(true);
    try {
      const pair = await compressProviderPhoto(file);
      setCoverPhoto(pair.coverDataUrl);
      setPendingFullPhoto(pair.fullDataUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Imeshindikana kupakia picha hii.'
      );
    } finally {
      setUploadingPhoto(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const addServiceRow = () => {
    if (extraServices.length >= 4) return;
    setExtraServices((prev) => [
      ...prev,
      { name: '', specialty: 'Deep Tissue', durationMin: 60, priceTsh: 70000 },
    ]);
  };

  const updateServiceRow = (
    idx: number,
    patch: Partial<EditableServiceRow>
  ) => {
    setExtraServices((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  };

  const removeServiceRow = (idx: number) => {
    setExtraServices((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Tafadhali weka jina kamili la mtaalamu.');
      return;
    }
    if (title.trim().length < 2) {
      setError('Tafadhali weka cheo / utaalamu wake.');
      return;
    }
    if (area.trim().length < 2) {
      setError('Tafadhali weka eneo / mtaa (mfano: Masaki, Mikocheni).');
      return;
    }
    if (bio.trim().length < 10) {
      setError('Tafadhali andika maelezo mafupi ya angalau herufi 10.');
      return;
    }

    setSaving(true);
    try {
      const nextPhotoCount = pendingFullPhoto
        ? Math.min(5, Math.max(1, (initialProfile?.photoCount || 0) + 1))
        : initialProfile?.photoCount || (coverPhoto ? 1 : 0);

      const saved = await adminSaveProviderProfile({
        userId: initialProfile?.userId,
        name,
        title,
        city,
        area,
        bio,
        experienceYears: Number(experienceYears) || 0,
        languages,
        studioAvailable,
        studioAddress,
        homeService,
        specialties,
        primaryServiceName,
        priceFromTsh: Number(priceFromTsh) || 50000,
        durationMin: Number(durationMin) || 60,
        extraServicesNote: serializeExtraServicesNote(extraServices),
        coverPhoto,
        photoCount: nextPhotoCount,
        status,
        verified: status === 'approved' ? verified : false,
        adminNote,
      });

      if (pendingFullPhoto) {
        try {
          await uploadProviderPhoto({
            userId: saved.userId,
            caption: `${saved.name} — Picha kuu`,
            dataUrl: pendingFullPhoto,
            isCover: true,
            order: 0,
          });
        } catch (phErr) {
          console.warn('Could not save gallery copy of cover photo:', phErr);
        }
      }

      onNotify(
        isNew
          ? `${saved.name} ameongezwa kikamilifu!`
          : `Taarifa za ${saved.name} zimesasishwa!`
      );
      onSaved(saved, isNew);
    } catch (err) {
      console.error('Admin save provider error:', err);
      setError('Imeshindikana kuhifadhi taarifa za mtaalamu. Hakikisha umehifadhi ukiwa Admin.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-xs flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? 'Ongeza Mtaalamu Mpya' : 'Hariri Mtaalamu'}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl my-4 bg-[#141414] border border-[#D4AF37]/45 rounded-2xl overflow-hidden shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-4 py-3.5 bg-[#0f0f0f] border-b border-zinc-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <BackButton onClick={onClose} label="Rudi" />
            <div className="min-w-0">
              <h2 className="font-serif-brand text-xl sm:text-2xl font-semibold text-white truncate">
                {isNew ? 'Ongeza Mtaalamu Mpya' : `Hariri: ${initialProfile?.name}`}
              </h2>
              <p className="text-[11px] text-zinc-400">
                Mabadiliko yanaonekana LIVE kwa wateja mara moja
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer shrink-0"
            aria-label="Funga"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/50 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Cover Photo Upload */}
          <div className="flex flex-wrap items-center gap-4 bg-[#1a1a1a] border border-zinc-800 rounded-xl p-3.5">
            {coverPhoto ? (
              <img
                src={coverPhoto}
                alt="Picha kuu"
                className="w-20 h-20 rounded-xl object-cover object-top border border-[#D4AF37]/50 shrink-0"
              />
            ) : (
              <div className="w-20 h-20 rounded-xl bg-zinc-800 border border-dashed border-zinc-600 flex items-center justify-center text-[10px] text-zinc-400 text-center px-1 shrink-0">
                Hakuna picha
              </div>
            )}
            <div className="space-y-2 flex-1 min-w-[180px]">
              <p className="text-xs font-semibold text-white">Picha ya Mtaalamu</p>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handlePhotoPick(e)}
                />
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => fileRef.current?.click()}
                  className="px-3 min-h-[36px] bg-[#D4AF37] hover:bg-[#e1be4e] text-[#0d0d0d] text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{uploadingPhoto ? 'Inachakata...' : coverPhoto ? 'Badili Picha' : 'Pakia Picha'}</span>
                </button>
                {coverPhoto && (
                  <button
                    type="button"
                    onClick={() => {
                      setCoverPhoto('');
                      setPendingFullPhoto(null);
                    }}
                    className="px-3 min-h-[36px] bg-zinc-800 hover:bg-red-950/60 text-zinc-300 hover:text-red-300 text-xs rounded-lg cursor-pointer"
                  >
                    Ondoa
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Core Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-zinc-300">Jina la Mtaalamu *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                placeholder="Mfano: Amina Juma"
                className="w-full min-h-[42px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-300">Cheo / Utaalamu *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={80}
                placeholder="Mfano: Mtaalamu wa Deep Tissue"
                className="w-full min-h-[42px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-300">Mji</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full min-h-[42px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
              >
                {Array.from(new Set([...citiesList, city].filter(Boolean))).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-300">Eneo / Mtaa *</label>
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                maxLength={60}
                placeholder="Mfano: Masaki / Mikocheni"
                className="w-full min-h-[42px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-300">Miaka ya Uzoefu</label>
              <input
                type="number"
                min={0}
                max={50}
                value={experienceYears}
                onChange={(e) => setExperienceYears(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white font-mono-num"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-300">Lugha</label>
              <input
                type="text"
                value={languages}
                onChange={(e) => setLanguages(e.target.value)}
                maxLength={60}
                placeholder="Kiswahili, Kiingereza"
                className="w-full min-h-[42px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
              />
            </div>
          </div>

          {/* Bio */}
          <div className="space-y-1">
            <label className="text-xs text-zinc-300">Maelezo / Bio *</label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
              maxLength={600}
              placeholder="Eleza uzoefu, mafunzo, na aina ya huduma unazotoa..."
              className="w-full p-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white resize-none"
            />
          </div>

          {/* Specialties */}
          <div className="space-y-1.5">
            <label className="text-xs text-zinc-300 block">Aina za Massage (Utaalamu)</label>
            <div className="flex flex-wrap gap-2">
              {ALL_SPECIALTIES.map((spec) => {
                const active = specialties.includes(spec);
                return (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => toggleSpecialty(spec)}
                    className={`px-3 min-h-[34px] rounded-lg text-xs font-semibold border cursor-pointer transition ${
                      active
                        ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0d0d0d]'
                        : 'bg-[#1a1a1a] border-zinc-700 text-zinc-300'
                    }`}
                  >
                    {spec}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Location flags */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#1a1a1a] border border-zinc-800 rounded-xl p-3.5">
            <label className="flex items-center gap-2.5 text-xs text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={studioAvailable}
                onChange={(e) => setStudioAvailable(e.target.checked)}
                className="w-4 h-4 accent-[#D4AF37]"
              />
              <span>Ana Ofisi / Studio Rasmi</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={homeService}
                onChange={(e) => setHomeService(e.target.checked)}
                className="w-4 h-4 accent-[#D4AF37]"
              />
              <span>Huduma Hotel / Lodge / Nyumbani</span>
            </label>
            {studioAvailable && (
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] text-zinc-400">Anwani ya Studio / Ofisi</label>
                <input
                  type="text"
                  value={studioAddress}
                  onChange={(e) => setStudioAddress(e.target.value)}
                  maxLength={160}
                  placeholder="Mfano: Haile Selassie Rd, Masaki, Dar es Salaam"
                  className="w-full min-h-[40px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white"
                />
              </div>
            )}
          </div>

          {/* Primary Service */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1 space-y-1">
              <label className="text-xs text-zinc-300">Huduma Kuu</label>
              <input
                type="text"
                value={primaryServiceName}
                onChange={(e) => setPrimaryServiceName(e.target.value)}
                maxLength={80}
                className="w-full min-h-[42px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-300">Bei (TSH)</label>
              <input
                type="number"
                min={1000}
                max={5000000}
                step={5000}
                value={priceFromTsh}
                onChange={(e) => setPriceFromTsh(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white font-mono-num"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-300">Muda (Dakika)</label>
              <input
                type="number"
                min={15}
                max={300}
                step={15}
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white font-mono-num"
              />
            </div>
          </div>

          {/* Extra Services */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-300">
                Huduma za Ziada (hadi 4)
              </label>
              {extraServices.length < 4 && (
                <button
                  type="button"
                  onClick={addServiceRow}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-[#1f1f1f] hover:bg-[#2a2a2a] border border-[#D4AF37]/40 text-[#D4AF37] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Ongeza Huduma</span>
                </button>
              )}
            </div>
            {extraServices.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-center bg-[#1a1a1a] border border-zinc-800 rounded-xl p-2.5"
              >
                <input
                  type="text"
                  value={row.name}
                  onChange={(e) => updateServiceRow(idx, { name: e.target.value })}
                  placeholder="Jina la huduma"
                  className="col-span-12 sm:col-span-4 min-h-[36px] px-2.5 bg-[#101010] border border-zinc-700 rounded-lg text-xs text-white"
                />
                <select
                  value={row.specialty}
                  onChange={(e) =>
                    updateServiceRow(idx, { specialty: e.target.value as Specialty })
                  }
                  className="col-span-5 sm:col-span-3 min-h-[36px] px-2 bg-[#101010] border border-zinc-700 rounded-lg text-xs text-white"
                >
                  {ALL_SPECIALTIES.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={row.durationMin}
                  onChange={(e) =>
                    updateServiceRow(idx, { durationMin: Number(e.target.value) })
                  }
                  placeholder="dk"
                  className="col-span-3 sm:col-span-2 min-h-[36px] px-2 bg-[#101010] border border-zinc-700 rounded-lg text-xs text-white font-mono-num"
                />
                <input
                  type="number"
                  value={row.priceTsh}
                  onChange={(e) =>
                    updateServiceRow(idx, { priceTsh: Number(e.target.value) })
                  }
                  placeholder="TSH"
                  className="col-span-3 sm:col-span-2 min-h-[36px] px-2 bg-[#101010] border border-zinc-700 rounded-lg text-xs text-white font-mono-num"
                />
                <button
                  type="button"
                  onClick={() => removeServiceRow(idx)}
                  className="col-span-1 flex items-center justify-center text-zinc-500 hover:text-red-400 cursor-pointer"
                  aria-label="Ondoa huduma"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Admin Publishing Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#161510] border border-[#D4AF37]/35 rounded-xl p-3.5">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#D4AF37]">
                Hali ya Kuonekana
              </label>
              <select
                value={status}
                onChange={(e) => {
                  const next = e.target.value as ProviderApprovalStatus;
                  setStatus(next);
                  if (next === 'approved') setVerified(true);
                }}
                className="w-full min-h-[40px] px-3 bg-[#101010] border border-zinc-700 rounded-xl text-xs text-white"
              >
                <option value="approved">LIVE — Imethibitishwa (Inaonekana kwa Wateja)</option>
                <option value="pending">Inasubiri Uhakiki</option>
                <option value="rejected">Imerudishwa</option>
                <option value="draft">Rasimu (Imefichwa)</option>
              </select>
            </div>
            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={status === 'approved' ? verified : false}
                  disabled={status !== 'approved'}
                  onChange={(e) => setVerified(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500"
                />
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Weka alama ya Verified Badge
                </span>
              </label>
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="text-[11px] text-zinc-400">Ujumbe wa Admin (hiari)</label>
              <input
                type="text"
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                maxLength={380}
                placeholder="Mfano: Imewekwa moja kwa moja na Admin."
                className="w-full min-h-[38px] px-3 bg-[#101010] border border-zinc-700 rounded-xl text-xs text-white"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-4 py-3.5 bg-[#0f0f0f] border-t border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 min-h-[42px] bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold rounded-xl cursor-pointer"
          >
            Ghairi
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 min-h-[42px] bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-60 text-[#0d0d0d] text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>
              {saving
                ? 'Inahifadhi...'
                : isNew
                  ? 'Ongeza Mtaalamu'
                  : 'Hifadhi Mabadiliko'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
