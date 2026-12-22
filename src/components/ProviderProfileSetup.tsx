import React, { useEffect, useRef, useState } from 'react';
import { CITIES, formatTsh } from '../data/therapists';
import {
  deleteProviderPhoto,
  listProviderPhotos,
  saveProviderProfile,
  updateProviderPhotoMeta,
  updateUserProfile,
  uploadProviderPhoto,
} from '../firebase';
import {
  ProviderPhoto,
  ProviderProfile,
  Specialty,
  UserProfile,
} from '../types/massacare';
import { compressProviderPhoto } from '../utils/imageCompress';
import {
  EditableServiceRow,
  parseExtraServicesNote,
  serializeExtraServicesNote,
} from '../utils/providerMapper';
import {
  BadgeCheck,
  Camera,
  CheckCircle2,
  Clock,
  ImagePlus,
  MessageSquare,
  Plus,
  Save,
  Send,
  ShieldAlert,
  Star,
  Trash2,
} from 'lucide-react';
import { BackButton } from './BackButton';

const ALL_SPECIALTIES: Specialty[] = [
  'Swedish',
  'Deep Tissue',
  'Hot Stone',
  'Aromatherapy',
  'Sports',
];

const MAX_PHOTOS = 5;

interface ProviderProfileSetupProps {
  account: UserProfile;
  existingProfile: ProviderProfile | null;
  onSaved: (profile: ProviderProfile) => void;
  onOpenAdminChat: () => void;
  onBack: () => void;
  onNotify: (msg: string) => void;
}

export const ProviderProfileSetup: React.FC<ProviderProfileSetupProps> = ({
  account,
  existingProfile,
  onSaved,
  onOpenAdminChat,
  onBack,
  onNotify,
}) => {
  const [name, setName] = useState(existingProfile?.name || account.name || '');
  const [title, setTitle] = useState(
    existingProfile?.title || 'Mtaalamu wa Tiba ya Mwili'
  );
  const [city, setCity] = useState(existingProfile?.city || account.city || 'Dar es Salaam');
  const [area, setArea] = useState(existingProfile?.area || '');
  const [bio, setBio] = useState(existingProfile?.bio || '');
  const [experienceYears, setExperienceYears] = useState<number>(
    existingProfile?.experienceYears ?? 2
  );
  const [languages, setLanguages] = useState(
    existingProfile?.languages || 'Kiswahili, Kiingereza'
  );
  const [studioAvailable, setStudioAvailable] = useState(
    existingProfile?.studioAvailable ?? true
  );
  const [studioAddress, setStudioAddress] = useState(
    existingProfile?.studioAddress || ''
  );
  const [homeService, setHomeService] = useState(
    existingProfile?.homeService ?? true
  );
  const [specialties, setSpecialties] = useState<Specialty[]>(
    existingProfile?.specialties?.length ? existingProfile.specialties : ['Swedish']
  );
  const [primaryServiceName, setPrimaryServiceName] = useState(
    existingProfile?.primaryServiceName || 'Swedish Relaxation Massage'
  );
  const [priceFromTsh, setPriceFromTsh] = useState<number>(
    existingProfile?.priceFromTsh ?? 70000
  );
  const [durationMin, setDurationMin] = useState<number>(
    existingProfile?.durationMin ?? 60
  );
  const [extraServices, setExtraServices] = useState<EditableServiceRow[]>(() =>
    parseExtraServicesNote(existingProfile?.extraServicesNote || '')
  );

  // Account private contact phone (stored only in /users/{uid})
  const [privatePhone, setPrivatePhone] = useState(account.phone || '');

  // Photos subcollection
  const [photos, setPhotos] = useState<ProviderPhoto[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [coverPhotoUrl, setCoverPhotoUrl] = useState(existingProfile?.coverPhoto || '');
  const [savingMode, setSavingMode] = useState<null | 'draft' | 'pending'>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync when existingProfile arrives from Firestore
  useEffect(() => {
    if (!existingProfile) return;
    setName(existingProfile.name);
    setTitle(existingProfile.title);
    setCity(existingProfile.city);
    setArea(existingProfile.area);
    setBio(existingProfile.bio);
    setExperienceYears(existingProfile.experienceYears);
    setLanguages(existingProfile.languages);
    setStudioAvailable(existingProfile.studioAvailable);
    setStudioAddress(existingProfile.studioAddress);
    setHomeService(existingProfile.homeService);
    setSpecialties(existingProfile.specialties);
    setPrimaryServiceName(existingProfile.primaryServiceName);
    setPriceFromTsh(existingProfile.priceFromTsh);
    setDurationMin(existingProfile.durationMin);
    setExtraServices(parseExtraServicesNote(existingProfile.extraServicesNote));
    setCoverPhotoUrl(existingProfile.coverPhoto);
  }, [existingProfile]);

  useEffect(() => {
    let active = true;
    const loadPhotos = async () => {
      setLoadingPhotos(true);
      try {
        const list = await listProviderPhotos(account.userId);
        if (active) setPhotos(list);
      } finally {
        if (active) setLoadingPhotos(false);
      }
    };
    void loadPhotos();
    return () => {
      active = false;
    };
  }, [account.userId]);

  const toggleSpecialty = (spec: Specialty) => {
    setSpecialties((prev) => {
      if (prev.includes(spec)) {
        return prev.length > 1 ? prev.filter((s) => s !== spec) : prev;
      }
      return prev.length >= 5 ? prev : [...prev, spec];
    });
  };

  const handleAddService = () => {
    if (extraServices.length >= 4) return;
    setExtraServices((prev) => [
      ...prev,
      { name: '', specialty: specialties[0] || 'Swedish', durationMin: 60, priceTsh: 80000 },
    ]);
  };

  const handleUpdateService = (
    index: number,
    patch: Partial<EditableServiceRow>
  ) => {
    setExtraServices((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  };

  const handleRemoveService = (index: number) => {
    setExtraServices((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) {
      onNotify(`Unaweza kupakia picha zisizozidi ${MAX_PHOTOS}.`);
      e.target.value = '';
      return;
    }

    const filesToUpload = Array.from(fileList).slice(0, remaining);
    setUploadingPhoto(true);
    setFormError(null);

    try {
      let nextOrder = photos.length;
      let latestCover = coverPhotoUrl;
      const uploaded: ProviderPhoto[] = [];

      for (const file of filesToUpload) {
        const { fullDataUrl, coverDataUrl } = await compressProviderPhoto(file);
        const makeCover = photos.length === 0 && uploaded.length === 0;
        const created = await uploadProviderPhoto({
          userId: account.userId,
          caption: makeCover ? 'Picha Kuu' : `Picha ya Huduma ${nextOrder + 1}`,
          dataUrl: fullDataUrl,
          isCover: makeCover,
          order: nextOrder,
        });
        uploaded.push(created);
        nextOrder += 1;
        if (makeCover) {
          latestCover = coverDataUrl;
        }
      }

      setPhotos((prev) => [...prev, ...uploaded]);
      if (latestCover && !coverPhotoUrl) {
        setCoverPhotoUrl(latestCover);
      }
      onNotify(
        uploaded.length === 1
          ? 'Picha imepakiwa salama!'
          : `Picha ${uploaded.length} zimepakiwa salama!`
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Imeshindikana kupakia picha. Jaribu picha nyingine.';
      setFormError(message);
      onNotify(message);
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSetCover = async (photo: ProviderPhoto) => {
    try {
      // Re-use photo dataUrl downsized if needed to fit coverPhoto 190k cap
      let nextCover = photo.dataUrl;
      if (nextCover.length > 180000) {
        const res = await fetch(photo.dataUrl);
        const blob = await res.blob();
        const file = new File([blob], 'cover.jpg', { type: 'image/jpeg' });
        const compressed = await compressProviderPhoto(file);
        nextCover = compressed.coverDataUrl;
      }
      await Promise.all(
        photos.map((p) =>
          p.id === photo.id
            ? updateProviderPhotoMeta(account.userId, p.id, { isCover: true })
            : p.isCover
              ? updateProviderPhotoMeta(account.userId, p.id, { isCover: false })
              : Promise.resolve()
        )
      );
      setPhotos((prev) =>
        prev.map((p) => ({ ...p, isCover: p.id === photo.id }))
      );
      setCoverPhotoUrl(nextCover);
      onNotify('Picha kuu imebadilishwa. Kumbuka kubonyeza Hifadhi / Tuma.');
    } catch {
      onNotify('Imeshindikana kuweka picha kuu.');
    }
  };

  const handleDeletePhoto = async (photo: ProviderPhoto) => {
    try {
      await deleteProviderPhoto(account.userId, photo.id);
      const remaining = photos.filter((p) => p.id !== photo.id);
      setPhotos(remaining);
      if (photo.isCover) {
        const fallback = remaining[0];
        if (fallback) {
          await updateProviderPhotoMeta(account.userId, fallback.id, { isCover: true });
          setCoverPhotoUrl(fallback.dataUrl.slice(0, 195000));
        } else {
          setCoverPhotoUrl('');
        }
      }
      onNotify('Picha imefutwa.');
    } catch {
      onNotify('Imeshindikana kufuta picha.');
    }
  };

  const handleCaptionBlur = async (photo: ProviderPhoto, nextCaption: string) => {
    try {
      await updateProviderPhotoMeta(account.userId, photo.id, { caption: nextCaption });
    } catch {
      // silent
    }
  };

  const handleSubmitProfile = async (targetStatus: 'draft' | 'pending') => {
    setFormError(null);

    if (name.trim().length < 2) {
      setFormError('Tafadhali weka jina lako au la studio (angalau herufi 2).');
      return;
    }
    if (title.trim().length < 2) {
      setFormError('Tafadhali weka cheo au maelezo mafupi ya huduma yako.');
      return;
    }
    if (area.trim().length < 2) {
      setFormError('Tafadhali weka eneo / mtaa wako (mfano: Masaki, Sinza, Njiro).');
      return;
    }
    if (bio.trim().length < 15 && targetStatus === 'pending') {
      setFormError('Tafadhali andika maelezo ya huduma na uzoefu wako (angalau herufi 15).');
      return;
    }
    if (primaryServiceName.trim().length < 2) {
      setFormError('Tafadhali weka jina la huduma yako kuu.');
      return;
    }
    if (!priceFromTsh || priceFromTsh < 1000) {
      setFormError('Tafadhali weka bei halali (angalau TSh 1,000).');
      return;
    }
    if (targetStatus === 'pending' && !homeService && !studioAvailable) {
      setFormError('Chagua angalau njia moja: Ofisi / Studio au Huduma ya Nyumbani.');
      return;
    }
    if (targetStatus === 'pending' && photos.length === 0) {
      setFormError('Tafadhali pakia angalau picha 1 kabla ya kutuma kwa Admin.');
      return;
    }

    setSavingMode(targetStatus);
    try {
      let safeCover = coverPhotoUrl;
      if (!safeCover && photos.length > 0) {
        const chosen = photos.find((p) => p.isCover) || photos[0];
        if (chosen.dataUrl.length <= 190000) {
          safeCover = chosen.dataUrl;
        } else {
          const res = await fetch(chosen.dataUrl);
          const blob = await res.blob();
          const file = new File([blob], 'cover.jpg', { type: 'image/jpeg' });
          const compressed = await compressProviderPhoto(file);
          safeCover = compressed.coverDataUrl;
        }
        setCoverPhotoUrl(safeCover);
      }

      const saved = await saveProviderProfile({
        userId: account.userId,
        name: name.trim(),
        title: title.trim(),
        city,
        area: area.trim(),
        bio: bio.trim() || 'Mtaalamu wa tiba ya mwili MassaCare Tz.',
        experienceYears,
        languages: languages.trim() || 'Kiswahili',
        studioAvailable,
        studioAddress: studioAddress.trim(),
        homeService,
        specialties,
        primaryServiceName: primaryServiceName.trim(),
        priceFromTsh,
        durationMin,
        extraServicesNote: serializeExtraServicesNote(extraServices),
        coverPhoto: safeCover,
        photoCount: photos.length,
        status: targetStatus,
      });

      // Keep private account phone/name/city synced in /users/{uid}
      try {
        await updateUserProfile(account.userId, {
          name: name.trim().slice(0, 60),
          email: account.email,
          phone: privatePhone.trim().slice(0, 24),
          city,
          therapistId: account.userId,
        });
      } catch {
        // non-blocking
      }

      onSaved(saved);
      if (targetStatus === 'pending') {
        onNotify('Taarifa na picha zimetumwa kwa Admin! Sasa unaweza kuchat naye.');
      } else {
        onNotify('Rasimu ya wasifu imehifadhiwa.');
      }
    } catch {
      setFormError('Imeshindikana kuhifadhi taarifa. Tafadhali jaribu tena.');
      onNotify('Imeshindikana kuhifadhi wasifu.');
    } finally {
      setSavingMode(null);
    }
  };

  const status = existingProfile?.status || 'draft';

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <BackButton onClick={onBack} label="Rudi Inbox" />
        <button
          type="button"
          onClick={onOpenAdminChat}
          className="px-3.5 min-h-[38px] bg-[#0a5c3a] hover:bg-[#0d7349] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Chat na Admin</span>
        </button>
      </div>

      {/* Status Card */}
      <div
        className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          status === 'approved'
            ? 'bg-emerald-950/35 border-emerald-500/45'
            : status === 'pending'
              ? 'bg-amber-950/30 border-[#D4AF37]/50'
              : status === 'rejected'
                ? 'bg-red-950/35 border-red-500/50'
                : 'bg-[#171717] border-[#D4AF37]/35'
        }`}
      >
        <div className="flex items-start gap-3">
          {status === 'approved' ? (
            <BadgeCheck className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
          ) : status === 'pending' ? (
            <Clock className="w-6 h-6 text-[#D4AF37] shrink-0 mt-0.5" />
          ) : status === 'rejected' ? (
            <ShieldAlert className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
          ) : (
            <Camera className="w-6 h-6 text-[#D4AF37] shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <p className="text-sm font-bold text-white">
              {status === 'approved'
                ? 'Wasifu Wako Umethibitishwa (LIVE)'
                : status === 'pending'
                  ? 'Inasubiri Uthibitisho wa Admin'
                  : status === 'rejected'
                    ? 'Inahitaji Marekebisho kutoka kwa Admin'
                    : 'Hatua ya 1: Jaza Taarifa & Pakia Picha Zako'}
            </p>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {status === 'approved'
                ? 'Wateja wote sasa wanakuona kwenye MassaCare Tz na wanaweza kuchat na kuweka booking.'
                : status === 'pending'
                  ? 'Admin amepokea taarifa na picha zako. Atachati nawe kukukagua na kukuthibitisha (Approve).'
                  : status === 'rejected'
                    ? existingProfile?.adminNote ||
                      'Admin amerudisha maombi yako. Kagua maelezo na picha kisha utume tena.'
                    : 'Baada ya kujaza taarifa na kupakia picha zako, bonyeza "Tuma kwa Admin". Admin atachati nawe kisha atakuthibitisha.'}
            </p>
            {status === 'approved' && (
              <p className="text-[11px] text-amber-200/90">
                Kumbuka: Ukibadilisha na kutuma upya wasifu, utarudi kwenye uhakiki wa Admin.
              </p>
            )}
          </div>
        </div>
        {(status === 'pending' || status === 'rejected') && (
          <button
            type="button"
            onClick={onOpenAdminChat}
            className="px-4 min-h-[40px] bg-[#D4AF37] text-[#0d0d0d] font-bold text-xs rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Fungua Chat ya Admin</span>
          </button>
        )}
      </div>

      {/* SECTION 1: PHOTOS UPLOAD */}
      <section className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif-brand text-2xl font-semibold text-white">
              Picha Zako ({photos.length}/{MAX_PHOTOS})
            </h2>
            <p className="text-xs text-zinc-400">
              Pakia picha yako ya wasifu, ofisi au vifaa vyako safi (JPG/PNG/WebP). Admin na wateja wataziona.
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => void handleFileSelect(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingPhoto || photos.length >= MAX_PHOTOS}
              onClick={() => fileInputRef.current?.click()}
              className="px-4 min-h-[42px] bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-50 text-[#0d0d0d] font-bold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" />
              <span>{uploadingPhoto ? 'Inapakia...' : 'Pakia Picha'}</span>
            </button>
          </div>
        </div>

        {loadingPhotos ? (
          <p className="text-xs text-zinc-500 py-4 text-center">Inapakia picha zako...</p>
        ) : photos.length === 0 ? (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-10 border-2 border-dashed border-zinc-700 hover:border-[#D4AF37]/60 rounded-2xl flex flex-col items-center justify-center gap-2 text-zinc-400 hover:text-[#D4AF37] transition cursor-pointer"
          >
            <Camera className="w-8 h-8" />
            <span className="text-xs font-semibold">
              Bonyeza hapa kuchagua picha zako (angalau 1, hadi {MAX_PHOTOS})
            </span>
            <span className="text-[11px] text-zinc-500">
              Picha zinapunguzwa ukubwa kiotomatiki ili zitumwe haraka
            </span>
          </button>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {photos.map((photo) => (
              <div
                key={photo.id}
                className={`bg-[#121212] rounded-xl overflow-hidden border ${
                  photo.isCover ? 'border-[#D4AF37]' : 'border-zinc-800'
                }`}
              >
                <div className="relative aspect-[4/3] bg-black">
                  <img
                    src={photo.dataUrl}
                    alt={photo.caption || 'Picha ya mtoa huduma'}
                    className="w-full h-full object-cover object-top"
                  />
                  {photo.isCover && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 bg-[#D4AF37] text-[#0d0d0d] text-[10px] font-bold rounded flex items-center gap-1">
                      <Star className="w-3 h-3 fill-[#0d0d0d]" />
                      Picha Kuu
                    </span>
                  )}
                </div>
                <div className="p-2.5 space-y-2">
                  <input
                    type="text"
                    defaultValue={photo.caption}
                    maxLength={80}
                    onBlur={(e) => void handleCaptionBlur(photo, e.target.value)}
                    placeholder="Maelezo mafupi ya picha (hiari)"
                    className="w-full min-h-[34px] px-2.5 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-lg text-xs text-white placeholder:text-zinc-500"
                  />
                  <div className="flex items-center justify-between gap-2">
                    {!photo.isCover ? (
                      <button
                        type="button"
                        onClick={() => void handleSetCover(photo)}
                        className="px-2.5 min-h-[32px] bg-[#1f1f1f] hover:bg-[#2b2b2b] border border-[#D4AF37]/40 text-[#D4AF37] text-[11px] font-semibold rounded-lg cursor-pointer"
                      >
                        Weka Picha Kuu
                      </button>
                    ) : (
                      <span className="text-[11px] text-emerald-400 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Inaonekana mbele
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeletePhoto(photo)}
                      className="px-2.5 min-h-[32px] text-red-400 hover:bg-red-950/40 text-[11px] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Futa</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SECTION 2: DETAILS FORM */}
      <section className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl p-5 space-y-4">
        <h2 className="font-serif-brand text-2xl font-semibold text-white">
          Taarifa Zako za Huduma
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-xs text-zinc-300">Jina kamili / Jina la kazi *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder="Mfano: Amina Juma"
              className="w-full min-h-[44px] px-3.5 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-zinc-300">Namba ya simu (Siri - Admin tu)</label>
            <input
              type="tel"
              value={privatePhone}
              onChange={(e) => setPrivatePhone(e.target.value)}
              maxLength={24}
              placeholder="+255 7XX XXX XXX"
              className="w-full min-h-[44px] px-3.5 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white font-mono-num"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-xs text-zinc-300">Cheo / Kichwa cha huduma *</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            placeholder="Mfano: Mtaalamu wa Swedish & Deep Tissue Massage"
            className="w-full min-h-[44px] px-3.5 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="block text-xs text-zinc-300">Mji *</label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full min-h-[44px] px-3 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-zinc-300">Eneo / Mtaa *</label>
            <input
              type="text"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              maxLength={60}
              placeholder="Mfano: Sinza, Masaki"
              className="w-full min-h-[44px] px-3.5 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-zinc-300">Uzoefu (Miaka)</label>
            <input
              type="number"
              min={0}
              max={50}
              value={experienceYears}
              onChange={(e) => setExperienceYears(Number(e.target.value))}
              className="w-full min-h-[44px] px-3.5 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white font-mono-num"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-xs text-zinc-300">
            Maelezo yako na huduma unazotoa * ({bio.length}/600)
          </label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={4}
            maxLength={600}
            placeholder="Elezea uzoefu wako, vifaa vyako, na kwa nini wateja wakuchague..."
            className="w-full p-3.5 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500 resize-none"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs text-zinc-300">Lugha unazozungumza</label>
          <input
            type="text"
            value={languages}
            onChange={(e) => setLanguages(e.target.value)}
            maxLength={60}
            placeholder="Kiswahili, Kiingereza"
            className="w-full min-h-[44px] px-3.5 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
          />
        </div>

        {/* Availability */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <label className="flex items-start gap-2.5 p-3 bg-[#121212] border border-zinc-800 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={studioAvailable}
              onChange={(e) => setStudioAvailable(e.target.checked)}
              className="mt-0.5 accent-[#D4AF37] w-4 h-4"
            />
            <span className="text-xs text-zinc-200">
              <strong className="block text-white">Nina Ofisi / Studio</strong>
              Wateja wanaweza kuja ofisini kwangu
            </span>
          </label>
          <label className="flex items-start gap-2.5 p-3 bg-[#121212] border border-zinc-800 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={homeService}
              onChange={(e) => setHomeService(e.target.checked)}
              className="mt-0.5 accent-[#D4AF37] w-4 h-4"
            />
            <span className="text-xs text-zinc-200">
              <strong className="block text-white">Natoa Huduma Nje / Hotel</strong>
              Mkutano wa kwanza Hotel / Lodge salama
            </span>
          </label>
        </div>

        {studioAvailable && (
          <div className="space-y-1">
            <label className="block text-xs text-zinc-300">
              Anwani ya Ofisi / Studio (itaonekana kwa wateja baada ya kuthibitishwa)
            </label>
            <input
              type="text"
              value={studioAddress}
              onChange={(e) => setStudioAddress(e.target.value)}
              maxLength={160}
              placeholder="Mfano: Barabara ya Ali Hassan Mwinyi, Suite 4"
              className="w-full min-h-[44px] px-3.5 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
            />
          </div>
        )}

        {/* Specialties */}
        <div className="space-y-2">
          <label className="block text-xs text-zinc-300">Aina za Massage unazofanya *</label>
          <div className="flex flex-wrap gap-2">
            {ALL_SPECIALTIES.map((spec) => {
              const active = specialties.includes(spec);
              return (
                <button
                  key={spec}
                  type="button"
                  onClick={() => toggleSpecialty(spec)}
                  className={`px-3.5 min-h-[38px] text-xs font-semibold rounded-xl border transition cursor-pointer ${
                    active
                      ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0d0d0d]'
                      : 'bg-[#121212] border-zinc-700 text-zinc-300 hover:border-zinc-500'
                  }`}
                >
                  {spec}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 3: SERVICES & PRICING */}
      <section className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-serif-brand text-2xl font-semibold text-white">
              Huduma & Bei Zako
            </h2>
            <p className="text-xs text-zinc-400">
              Weka huduma kuu na ongeza hadi huduma 4 za ziada (TSh).
            </p>
          </div>
          {extraServices.length < 4 && (
            <button
              type="button"
              onClick={handleAddService}
              className="px-3 min-h-[36px] bg-[#1f1f1f] hover:bg-[#2a2a2a] border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-semibold rounded-xl inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ongeza</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3.5 bg-[#121212] border border-[#D4AF37]/30 rounded-xl">
          <div className="sm:col-span-6 space-y-1">
            <label className="block text-[11px] text-[#D4AF37] font-semibold">
              Huduma Kuu *
            </label>
            <input
              type="text"
              value={primaryServiceName}
              onChange={(e) => setPrimaryServiceName(e.target.value)}
              maxLength={80}
              placeholder="Mfano: Swedish Full Body"
              className="w-full min-h-[40px] px-3 bg-[#1a1a1a] border border-zinc-700 rounded-lg text-xs text-white"
            />
          </div>
          <div className="sm:col-span-3 space-y-1">
            <label className="block text-[11px] text-zinc-400">Dakika</label>
            <input
              type="number"
              min={15}
              max={300}
              value={durationMin}
              onChange={(e) => setDurationMin(Number(e.target.value))}
              className="w-full min-h-[40px] px-3 bg-[#1a1a1a] border border-zinc-700 rounded-lg text-xs text-white font-mono-num"
            />
          </div>
          <div className="sm:col-span-3 space-y-1">
            <label className="block text-[11px] text-zinc-400">Bei (TSh)</label>
            <input
              type="number"
              min={1000}
              max={5000000}
              value={priceFromTsh}
              onChange={(e) => setPriceFromTsh(Number(e.target.value))}
              className="w-full min-h-[40px] px-3 bg-[#1a1a1a] border border-zinc-700 rounded-lg text-xs text-white font-mono-num"
            />
          </div>
          <p className="sm:col-span-12 text-[11px] text-zinc-400">
            Inaonekana kama: <strong className="text-[#D4AF37]">{formatTsh(priceFromTsh || 0)}</strong>
          </p>
        </div>

        {extraServices.map((row, idx) => (
          <div
            key={idx}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 bg-[#121212] border border-zinc-800 rounded-xl"
          >
            <input
              type="text"
              value={row.name}
              onChange={(e) => handleUpdateService(idx, { name: e.target.value })}
              maxLength={50}
              placeholder={`Huduma ya ziada #${idx + 1}`}
              className="sm:col-span-4 min-h-[38px] px-3 bg-[#1a1a1a] border border-zinc-700 rounded-lg text-xs text-white"
            />
            <select
              value={row.specialty}
              onChange={(e) =>
                handleUpdateService(idx, { specialty: e.target.value as Specialty })
              }
              className="sm:col-span-3 min-h-[38px] px-2 bg-[#1a1a1a] border border-zinc-700 rounded-lg text-xs text-white"
            >
              {ALL_SPECIALTIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={15}
              max={300}
              value={row.durationMin}
              onChange={(e) =>
                handleUpdateService(idx, { durationMin: Number(e.target.value) })
              }
              placeholder="Dk"
              className="sm:col-span-2 min-h-[38px] px-2 bg-[#1a1a1a] border border-zinc-700 rounded-lg text-xs text-white font-mono-num"
            />
            <div className="sm:col-span-3 flex items-center gap-1.5">
              <input
                type="number"
                min={1000}
                max={5000000}
                value={row.priceTsh}
                onChange={(e) =>
                  handleUpdateService(idx, { priceTsh: Number(e.target.value) })
                }
                placeholder="TSh"
                className="flex-1 min-w-0 min-h-[38px] px-2 bg-[#1a1a1a] border border-zinc-700 rounded-lg text-xs text-white font-mono-num"
              />
              <button
                type="button"
                onClick={() => handleRemoveService(idx)}
                className="p-2 text-zinc-500 hover:text-red-400 cursor-pointer shrink-0"
                aria-label="Ondoa huduma"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </section>

      {formError && (
        <div className="bg-red-950/50 border border-red-500/50 text-red-200 text-xs rounded-xl p-3.5">
          {formError}
        </div>
      )}

      {/* ACTIONS */}
      <div className="flex flex-col sm:flex-row gap-3 pb-4">
        <button
          type="button"
          disabled={savingMode !== null}
          onClick={() => void handleSubmitProfile('draft')}
          className="sm:flex-1 min-h-[48px] bg-[#1e1e1e] hover:bg-[#2a2a2a] border border-zinc-700 text-zinc-100 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4 text-[#D4AF37]" />
          <span>{savingMode === 'draft' ? 'Inahifadhi...' : 'Hifadhi Rasimu'}</span>
        </button>
        <button
          type="button"
          disabled={savingMode !== null}
          onClick={() => void handleSubmitProfile('pending')}
          className="sm:flex-[2] min-h-[48px] bg-[#D4AF37] hover:bg-[#e1be4e] text-[#0d0d0d] text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-lg"
        >
          <Send className="w-4 h-4" />
          <span>
            {savingMode === 'pending'
              ? 'Inatuma kwa Admin...'
              : 'Tuma kwa Admin Akague & Akuthibitishe'}
          </span>
        </button>
      </div>
    </div>
  );
};
