import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  auth,
  createBooking,
  deleteBooking,
  isAdminUser,
  listApprovedProviderProfiles,
  listMyBookings,
  listProviderPhotos,
  loadOrCreateUserProfile,
  logoutFirebase,
  normalizeTanzaniaPhone,
  subscribeAppConfig,
  subscribeClientConversations,
  subscribeMyUserProfile,
  updateBookingStatus,
  updateUserProfile,
} from './firebase';
import {
  CITIES,
  FILTER_OPTIONS,
  FilterOption,
  formatTsh,
  HERO_SPA_IMAGE,
  THERAPISTS,
} from './data/therapists';
import { providerProfileToTherapist } from './utils/providerMapper';
import {
  ADMIN_EMAIL,
  AppConfig,
  AppRole,
  AppTab,
  Booking,
  BookingStatus,
  Conversation,
  DEFAULT_APP_CONFIG,
  LocationType,
  Therapist,
  TherapistService,
  UserProfile,
} from './types/massacare';
import { SplashScreen } from './components/SplashScreen';
import { MassaCareAuth, PendingSignupMeta } from './components/MassaCareAuth';
import { AdminPasswordGate } from './components/AdminPasswordGate';
import { CompleteProfileScreen } from './components/CompleteProfileScreen';
import { TherapistCard } from './components/TherapistCard';
import { BookingModal } from './components/BookingModal';
import { ReviewsModal } from './components/ReviewsModal';
import { ChatDrawer } from './components/ChatDrawer';
import { ProviderDashboard } from './components/ProviderDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { SafetyBanner } from './components/SafetyBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BackButton } from './components/BackButton';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ShareAppButton } from './components/ShareAppModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  BadgeCheck,
  Ban,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Home,
  LogOut,
  MapPin,
  MessageSquare,
  PhoneCall,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  XCircle,
} from 'lucide-react';

type BookingFilter = 'Zote' | BookingStatus;

export function AppContent() {
  const [stage, setStage] = useState<'splash' | 'auth' | 'app'>('splash');
  const [selectedRole, setSelectedRole] = useState<AppRole>('client');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const hasChosenRoleRef = React.useRef(false);
  const selectedRoleRef = React.useRef<AppRole>('client');
  const pendingSignupRef = React.useRef<PendingSignupMeta | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  // Admin Bearer token held strictly in memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminLockSource, setAdminLockSource] = useState<'env' | 'setup'>('setup');

  const [tab, setTab] = useState<AppTab>('home');
  const [activeFilter, setActiveFilter] = useState<FilterOption>('Wote');
  const [bookingFilter, setBookingFilter] = useState<BookingFilter>('Zote');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [clientConversations, setClientConversations] = useState<Conversation[]>([]);
  const [approvedCommunityTherapists, setApprovedCommunityTherapists] = useState<Therapist[]>([]);
  const [appConfig, setAppConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG);

  const [bookingTarget, setBookingTarget] = useState<{
    therapist: Therapist;
    service?: TherapistService;
  } | null>(null);
  const [chatTarget, setChatTarget] = useState<Therapist | null>(null);
  const [reviewsTarget, setReviewsTarget] = useState<Therapist | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  // Profile edit form state
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCity, setEditCity] = useState('Dar es Salaam');
  const [savingProfile, setSavingProfile] = useState(false);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  useEffect(() => {
    selectedRoleRef.current = selectedRole;
  }, [selectedRole]);

  useEffect(() => {
    const unsub = subscribeAppConfig((cfg) => setAppConfig(cfg));
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setBookings([]);
        setClientConversations([]);
        return;
      }

      const pending = pendingSignupRef.current;
      pendingSignupRef.current = null;
      const firestoreRole: 'client' | 'therapist' =
        pending?.role || (selectedRoleRef.current === 'provider' ? 'therapist' : 'client');
      try {
        const loaded = await loadOrCreateUserProfile(user, {
          name: pending?.name,
          phone: pending?.phone,
          city: pending?.city,
          role: firestoreRole,
        });
        setProfile(loaded);
        setEditName(loaded.name);
        setEditPhone(loaded.phone);
        setEditCity(loaded.city);
        if (hasChosenRoleRef.current && selectedRoleRef.current !== 'admin') {
          setStage('app');
        }
      } catch (err) {
        console.error('Failed loading user profile:', err);
        showToast('Imeshindikana kupakia akaunti yako kutoka Firebase.');
      }
    });
    return () => unsub();
  }, []);

  // Load client's own bookings from Firestore
  useEffect(() => {
    if (stage !== 'app' || !authUser || selectedRole !== 'client') return;
    let active = true;
    const load = async () => {
      setLoadingBookings(true);
      try {
        const rows = await listMyBookings(authUser.uid);
        if (active) setBookings(rows);
      } catch (err) {
        console.error('Failed loading bookings:', err);
      } finally {
        if (active) setLoadingBookings(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [stage, authUser, selectedRole]);

  // Live subscription to client's conversations
  useEffect(() => {
    if (stage !== 'app' || !authUser || selectedRole !== 'client') return;
    const unsub = subscribeClientConversations(authUser.uid, (list) => {
      setClientConversations(list);
    });
    return () => unsub();
  }, [stage, authUser, selectedRole]);

  // Load Admin-approved community providers + their gallery photos for the client marketplace
  useEffect(() => {
    if (stage !== 'app' || !authUser || selectedRole !== 'client') return;
    let active = true;
    const loadApproved = async () => {
      try {
        const profiles = await listApprovedProviderProfiles();
        if (!active) return;
        const mapped = await Promise.all(
          profiles.map(async (p) => {
            const photos = p.photoCount > 0 ? await listProviderPhotos(p.userId) : [];
            return providerProfileToTherapist(p, photos);
          })
        );
        if (active) setApprovedCommunityTherapists(mapped);
      } catch (err) {
        console.warn('Could not load approved community providers:', err);
      }
    };
    void loadApproved();
    return () => {
      active = false;
    };
  }, [stage, authUser, selectedRole]);

  // Live subscription to current user's own block status so Admin blocks take effect immediately
  useEffect(() => {
    if (!authUser) return;
    const unsub = subscribeMyUserProfile(authUser.uid, (patch) => {
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              blocked: Boolean(patch.blocked),
              blockedReason: patch.blockedReason || '',
              blockedAt: patch.blockedAt,
            }
          : prev
      );
    });
    return () => unsub();
  }, [authUser]);

  // Support phone hardware / browser Back button cleanly across modals, tabs, and splash
  const popHandlingRef = React.useRef(false);
  useEffect(() => {
    if (popHandlingRef.current) {
      popHandlingRef.current = false;
      return;
    }
    const isInner =
      stage !== 'splash' ||
      tab !== 'home' ||
      Boolean(bookingTarget) ||
      Boolean(chatTarget) ||
      Boolean(reviewsTarget);
    if (isInner) {
      window.history.pushState({ mc: true }, '');
    }
  }, [stage, tab, bookingTarget, chatTarget, reviewsTarget]);

  useEffect(() => {
    const handlePopState = () => {
      popHandlingRef.current = true;
      if (bookingTarget) {
        setBookingTarget(null);
        return;
      }
      if (chatTarget) {
        setChatTarget(null);
        return;
      }
      if (reviewsTarget) {
        setReviewsTarget(null);
        return;
      }
      if (stage === 'app' && tab !== 'home') {
        setTab('home');
        return;
      }
      if (stage === 'app' || stage === 'auth') {
        hasChosenRoleRef.current = false;
        setAdminToken(null);
        setStage('splash');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [bookingTarget, chatTarget, reviewsTarget, stage, tab]);

  const visibleCities = useMemo(() => {
    const parsed = appConfig.citiesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return parsed.length > 0 ? parsed : Array.from(CITIES);
  }, [appConfig.citiesText]);

  const allTherapists = useMemo(() => {
    const hiddenIds = new Set(
      appConfig.hiddenFeaturedIds
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );
    const visibleFeatured = THERAPISTS.filter((t) => !hiddenIds.has(t.id));
    const existingIds = new Set(THERAPISTS.map((t) => t.id));
    const uniqueApproved = approvedCommunityTherapists.filter(
      (t) => !existingIds.has(t.id)
    );
    return [...uniqueApproved, ...visibleFeatured];
  }, [approvedCommunityTherapists, appConfig.hiddenFeaturedIds]);

  const findTherapistById = (id: string) =>
    allTherapists.find((t) => t.id === id);

  const filteredTherapists = useMemo(() => {
    if (activeFilter === 'Wote') return allTherapists;
    if (activeFilter === 'Nyumbani') return allTherapists.filter((t) => t.homeService);
    if (visibleCities.includes(activeFilter) || CITIES.includes(activeFilter as (typeof CITIES)[number])) {
      return allTherapists.filter((t) => t.city === activeFilter);
    }
    return allTherapists.filter((t) =>
      t.specialties.some((sp) => sp === activeFilter)
    );
  }, [activeFilter, allTherapists, visibleCities]);

  const filteredBookings = useMemo(() => {
    if (bookingFilter === 'Zote') return bookings;
    return bookings.filter((b) => b.status === bookingFilter);
  }, [bookings, bookingFilter]);

  const activeBookingsCount = useMemo(
    () => bookings.filter((b) => b.status === 'Imethibitishwa').length,
    [bookings]
  );

  const handleConfirmBooking = async (payload: {
    therapist: Therapist;
    service: TherapistService;
    date: string;
    timeSlot: string;
    locationType: LocationType;
    address: string;
    notes: string;
  }) => {
    if (!authUser || !profile) {
      showToast('Tafadhali ingia kwenye akaunti kwanza.');
      return;
    }
    const created = await createBooking({
      userId: authUser.uid,
      clientName: profile.name || 'Mteja',
      therapistId: payload.therapist.id,
      therapistName: payload.therapist.name,
      serviceName: payload.service.name,
      priceTsh: payload.service.priceTsh,
      durationMin: payload.service.durationMin,
      date: payload.date,
      timeSlot: payload.timeSlot,
      locationType: payload.locationType,
      address: payload.address,
      notes: payload.notes,
    });
    setBookings((prev) => [created, ...prev]);
    setBookingTarget(null);
    setTab('bookings');
    showToast(`Booking na ${payload.therapist.name} imethibitishwa.`);
  };

  const handleBookingStatusChange = async (id: string, status: BookingStatus) => {
    try {
      await updateBookingStatus(id, status);
      setBookings((prev) =>
        prev.map((b) => (b.id === id ? { ...b, status, updatedAtMs: Date.now() } : b))
      );
      showToast(
        status === 'Imekamilika'
          ? 'Booking imewekwa kama imekamilika.'
          : 'Booking imeghairiwa.'
      );
    } catch {
      showToast('Imeshindikana kubadili hali ya booking.');
    }
  };

  const handleDeleteBooking = async (id: string) => {
    try {
      await deleteBooking(id);
      setBookings((prev) => prev.filter((b) => b.id !== id));
      showToast('Booking imeondolewa kwenye database.');
    } catch {
      showToast('Imeshindikana kufuta booking.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !profile) return;
    setSavingProfile(true);
    const next: UserProfile = {
      ...profile,
      name: editName.trim().slice(0, 60) || 'Mteja',
      phone: editPhone.trim().slice(0, 24),
      city: editCity,
      updatedAt: Date.now(),
    };
    try {
      await updateUserProfile(authUser.uid, {
        name: next.name,
        email: next.email,
        phone: next.phone,
        city: next.city,
      });
      setProfile(next);
      showToast('Taarifa za akaunti zimehifadhiwa.');
    } catch {
      showToast('Imeshindikana kuhifadhi taarifa. Jaribu tena.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChooseRole = (role: AppRole) => {
    hasChosenRoleRef.current = true;
    setSelectedRole(role);
    selectedRoleRef.current = role;
    if (role === 'admin') {
      // ALWAYS require Admin password whenever Admin is selected
      setAdminToken(null);
      setStage('auth');
      return;
    }
    setAdminToken(null);
    if (authUser && profile) {
      setStage('app');
    } else {
      setStage('auth');
    }
  };

  const handleSwitchRole = () => {
    hasChosenRoleRef.current = false;
    setAdminToken(null);
    setStage('splash');
  };

  const handleLogout = async () => {
    if (authUser) {
      await logoutFirebase();
    }
    hasChosenRoleRef.current = false;
    pendingSignupRef.current = null;
    setAdminToken(null);
    setProfile(null);
    setStage('splash');
    setTab('home');
  };

  const handleCompleteProfile = async (updates: {
    name: string;
    phone: string;
    city: string;
  }) => {
    if (!authUser || !profile) return;
    await updateUserProfile(authUser.uid, {
      name: updates.name,
      email: profile.email,
      phone: updates.phone,
      city: updates.city,
    });
    const next: UserProfile = {
      ...profile,
      name: updates.name,
      phone: updates.phone,
      city: updates.city,
      updatedAt: Date.now(),
    };
    setProfile(next);
    setEditName(next.name);
    setEditPhone(next.phone);
    setEditCity(next.city);
    setStage('app');
    showToast('Akaunti yako imekamilika! Karibu MassaCare Tz.');
  };

  if (!authReady || stage === 'splash') {
    return (
      <>
        <SplashScreen onChooseRole={handleChooseRole} appConfig={appConfig} />
        <OfflineIndicator />
      </>
    );
  }

  const authorizedAdmin = isAdminUser(authUser);

  // Admin has its own Google owner login (Step 1) + local Admin password (Step 2)
  if (selectedRole === 'admin') {
    if (!authorizedAdmin || !adminToken) {
      return (
        <AdminPasswordGate
          hasAuthUser={Boolean(authUser)}
          userEmail={authUser?.email || ''}
          isAuthorizedAdmin={authorizedAdmin}
          onBack={handleSwitchRole}
          onUnlocked={(token, source) => {
            setAdminToken(token);
            setAdminLockSource(source);
            setStage('app');
          }}
        />
      );
    }
  } else {
    if (stage === 'auth' || !authUser || !profile) {
      return (
        <MassaCareAuth
          selectedRole={selectedRole}
          onPendingSignup={(meta) => {
            pendingSignupRef.current = meta;
          }}
          onBack={handleSwitchRole}
        />
      );
    }

    // Force clients & providers to finish account details (valid TZ phone & name) before entering app
    const hasCompleteAccount =
      profile.name.trim().length >= 2 &&
      Boolean(normalizeTanzaniaPhone(profile.phone));
    if (!hasCompleteAccount) {
      return (
        <CompleteProfileScreen
          profile={profile}
          roleLabel={selectedRole === 'provider' ? 'Mtoa Huduma / Fundi' : 'Mteja'}
          onComplete={handleCompleteProfile}
          onBack={handleSwitchRole}
          onLogout={() => void handleLogout()}
        />
      );
    }

    // Immediate lockout screen when Admin has blocked this account
    if (profile.blocked && !authorizedAdmin) {
      return (
        <div className="min-h-screen bg-[#0d0d0d] text-zinc-100 flex items-center justify-center p-5">
          <div className="w-full max-w-md bg-[#161616] border border-red-600/70 rounded-2xl p-6 space-y-5 shadow-2xl text-center">
            <div className="flex justify-start">
              <BackButton onClick={handleSwitchRole} label="Rudi Nyuma" />
            </div>
            <div className="w-14 h-14 rounded-2xl bg-red-600/20 border border-red-500/40 flex items-center justify-center mx-auto">
              <Ban className="w-7 h-7 text-red-400" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-serif-brand text-3xl font-semibold text-white">
                Akaunti Yako Imezuiwa
              </h1>
              <p className="text-sm text-zinc-300 leading-relaxed">
                {profile.blockedReason ||
                  'Admin wa MassaCare Tz amezuia akaunti hii kutokana na ukiukwaji wa sera za usalama.'}
              </p>
            </div>
            <div className="bg-[#101010] border border-zinc-800 rounded-xl p-4 space-y-1.5 text-xs text-zinc-300">
              <p>Kama unaamini hili ni kosa, wasiliana na Admin:</p>
              <a
                href={`tel:${(appConfig.adminPhoneDisplay || '+255712345678').replace(/[^+\d]/g, '') || '+255712345678'}`}
                className="inline-flex items-center gap-1.5 font-mono-num text-base font-bold text-[#ffcc00]"
              >
                <PhoneCall className="w-4 h-4" />
                <span>{appConfig.adminPhoneDisplay || DEFAULT_APP_CONFIG.adminPhoneDisplay}</span>
              </a>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="w-full min-h-[46px] border border-zinc-700 hover:border-red-500/50 text-zinc-200 text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Ondoka kwenye Akaunti</span>
            </button>
          </div>
        </div>
      );
    }
  }

  if (selectedRole === 'admin') {
    const adminProfile: UserProfile = profile || {
      userId: 'local_admin',
      name: 'Admin MassaCare Tz',
      email: ADMIN_EMAIL,
      phone: '',
      city: 'Dar es Salaam',
      role: 'therapist',
    };
    return (
      <>
        <SafetyBanner
          textSw={appConfig.safetyBannerSw}
          textEn={appConfig.safetyBannerEn}
          announcement={appConfig.announcement}
          announcementActive={appConfig.announcementActive}
        />
        <AdminDashboard
          profile={adminProfile}
          isAuthorizedAdmin={authorizedAdmin}
          adminToken={adminToken || ''}
          adminLockSource={adminLockSource}
          onTokenRefreshed={(nextToken) => setAdminToken(nextToken)}
          onSwitchRole={handleSwitchRole}
          onLogout={handleLogout}
          onNotify={showToast}
          appConfig={appConfig}
          onAppConfigSaved={(next) => setAppConfig(next)}
        />
        <OfflineIndicator />
        {toast && (
          <div
            role="status"
            className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] max-w-[90vw] bg-[#D4AF37] text-[#0d0d0d] text-xs sm:text-sm font-bold px-4 py-2.5 rounded-full shadow-xl text-center"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  if (!profile) {
    return null;
  }

  if (selectedRole === 'provider') {
    return (
      <>
        <SafetyBanner
          textSw={appConfig.safetyBannerSw}
          textEn={appConfig.safetyBannerEn}
          announcement={appConfig.announcement}
          announcementActive={appConfig.announcementActive}
        />
        <ProviderDashboard
          profile={profile}
          isAdmin={authorizedAdmin}
          onSwitchRole={handleSwitchRole}
          onLogout={handleLogout}
          onNotify={showToast}
        />
        <OfflineIndicator />
        {toast && (
          <div
            role="status"
            className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] max-w-[90vw] bg-[#D4AF37] text-[#0d0d0d] text-xs sm:text-sm font-bold px-4 py-2.5 rounded-full shadow-xl text-center"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  const navItems: { id: AppTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'home', label: 'Nyumbani', icon: <Home className="w-5 h-5" /> },
    {
      id: 'bookings',
      label: 'Booking',
      icon: <CalendarCheck className="w-5 h-5" />,
      badge: activeBookingsCount > 0 ? activeBookingsCount : undefined,
    },
    { id: 'chats', label: 'Chat', icon: <MessageSquare className="w-5 h-5" /> },
    { id: 'profile', label: 'Akaunti', icon: <UserIcon className="w-5 h-5" /> },
  ];

  const statusTextColor = (status: BookingStatus) => {
    if (status === 'Imethibitishwa') return 'text-emerald-400';
    if (status === 'Imekamilika') return 'text-[#D4AF37]';
    return 'text-zinc-500';
  };

  const handleBackNavigation = () => {
    if (bookingTarget) {
      setBookingTarget(null);
      return;
    }
    if (chatTarget) {
      setChatTarget(null);
      return;
    }
    if (reviewsTarget) {
      setReviewsTarget(null);
      return;
    }
    if (tab !== 'home') {
      setTab('home');
      return;
    }
    handleSwitchRole();
  };

  return (
    <div className="min-h-screen bg-[#0d0d0d] text-zinc-100 pb-24 sm:pb-10">
      <SafetyBanner
        textSw={appConfig.safetyBannerSw}
        textEn={appConfig.safetyBannerEn}
        announcement={appConfig.announcement}
        announcementActive={appConfig.announcementActive}
      />
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 bg-[#0d0d0d]/92 backdrop-blur-md border-b border-zinc-800/90">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 shrink-0">
            <BackButton onClick={handleBackNavigation} label="Rudi" />
            <button
              type="button"
              onClick={() => setTab('home')}
              className="flex items-baseline gap-1 cursor-pointer shrink-0"
            >
              <span className="font-serif-brand text-2xl sm:text-[26px] font-semibold text-white tracking-tight">
                MassaCare
              </span>
              <span className="font-serif-brand text-2xl sm:text-[26px] font-semibold text-[#D4AF37]">
                Tz
              </span>
            </button>
          </div>

          <nav className="hidden sm:flex items-center gap-6">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`text-sm font-medium transition whitespace-nowrap cursor-pointer ${
                  tab === item.id ? 'text-[#D4AF37]' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {item.label}
                {item.badge ? ` (${item.badge})` : ''}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 text-xs text-zinc-300 shrink-0">
            <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span className="hidden xs:inline">{profile.city}</span>
            <ShareAppButton variant="icon" label="Shiriki App" />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7">
        {/* HOME TAB */}
        {tab === 'home' && (
          <div className="space-y-6">
            <section className="relative rounded-2xl overflow-hidden border border-[#D4AF37]/25 bg-[#141414] min-h-[190px] sm:min-h-[220px] flex items-end">
              <img
                src={HERO_SPA_IMAGE}
                alt="Mazingira ya tiba ya MassaCare Tz"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-50"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0d0d0d] via-[#0d0d0d]/75 to-[#0a5c3a]/25" />
              <div className="relative z-10 p-5 sm:p-7 max-w-xl space-y-2">
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#D4AF37] font-medium">
                  Karibu, {profile.name.split(' ')[0]}
                </p>
                <h1 className="font-serif-brand text-3xl sm:text-4xl font-semibold text-white leading-[1.08]">
                  {appConfig.heroTitle || DEFAULT_APP_CONFIG.heroTitle}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-300">
                  {appConfig.heroSubtitle || DEFAULT_APP_CONFIG.heroSubtitle}
                </p>
              </div>
            </section>

            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 border-b border-zinc-800/80">
              {FILTER_OPTIONS.map((option) => {
                const active = activeFilter === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setActiveFilter(option)}
                    className={`whitespace-nowrap px-3.5 min-h-[40px] text-xs font-medium border-b-2 transition cursor-pointer shrink-0 ${
                      active
                        ? 'border-[#D4AF37] text-[#D4AF37]'
                        : 'border-transparent text-zinc-400 hover:text-white'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-serif-brand text-2xl font-semibold text-white">
                Wataalamu Waliothibitishwa
              </h2>
              <span className="text-xs text-zinc-400 font-mono-num">
                {filteredTherapists.length} wanapatikana
              </span>
            </div>

            {filteredTherapists.length === 0 ? (
              <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-8 text-center space-y-3">
                <p className="text-sm text-zinc-300">
                  Hakuna mtaalamu anayelingana na kichujio &quot;{activeFilter}&quot;.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveFilter('Wote')}
                  className="px-4 py-2 text-xs font-medium text-[#D4AF37] border border-[#D4AF37]/40 rounded-lg hover:bg-[#D4AF37]/10 cursor-pointer"
                >
                  Onyesha wote
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredTherapists.map((therapist) => (
                  <TherapistCard
                    key={therapist.id}
                    therapist={therapist}
                    onBook={(t, svc) => setBookingTarget({ therapist: t, service: svc })}
                    onChat={(t) => setChatTarget(t)}
                    onOpenReviews={(t) => setReviewsTarget(t)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* BOOKINGS TAB */}
        {tab === 'bookings' && (
          <div className="space-y-5 max-w-3xl">
            <BackButton onClick={() => setTab('home')} label="Rudi Nyumbani" />
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="font-serif-brand text-3xl font-semibold text-white">
                  Booking Zangu
                </h1>
                <p className="text-sm text-zinc-400">
                  Simamia miadi yako yote ya studio na nyumbani.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('home')}
                className="px-4 min-h-[40px] bg-[#D4AF37] hover:bg-[#e1be4e] text-[#0d0d0d] text-xs font-semibold rounded-xl transition cursor-pointer"
              >
                Weka Miadi Mpya
              </button>
            </div>

            <div className="flex gap-2 overflow-x-auto no-scrollbar border-b border-zinc-800">
              {(['Zote', 'Imethibitishwa', 'Imekamilika', 'Imeghairiwa'] as BookingFilter[]).map(
                (status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setBookingFilter(status)}
                    className={`whitespace-nowrap px-3 min-h-[40px] text-xs font-medium border-b-2 transition cursor-pointer ${
                      bookingFilter === status
                        ? 'border-[#D4AF37] text-[#D4AF37]'
                        : 'border-transparent text-zinc-400 hover:text-white'
                    }`}
                  >
                    {status}
                  </button>
                )
              )}
            </div>

            {loadingBookings ? (
              <p className="text-sm text-zinc-500 py-10 text-center">Inapakia booking zako...</p>
            ) : filteredBookings.length === 0 ? (
              <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-8 text-center space-y-3">
                <CalendarCheck className="w-8 h-8 text-[#D4AF37]/70 mx-auto" />
                <p className="text-sm text-zinc-300">
                  Huna booking yoyote katika kichujio hiki bado.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('home')}
                  className="px-5 py-2.5 bg-[#0a5c3a] hover:bg-[#0d7349] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Chagua Mtaalamu
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredBookings.map((booking) => {
                  const therapist = findTherapistById(booking.therapistId);
                  return (
                    <div
                      key={booking.id}
                      className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-serif-brand text-xl font-semibold text-white">
                            {booking.therapistName}
                          </h3>
                          <p className="text-xs text-zinc-300 mt-0.5">
                            {booking.serviceName} · {booking.durationMin} dk
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono-num text-sm font-bold text-[#D4AF37]">
                            {formatTsh(booking.priceTsh)}
                          </p>
                          <p className={`text-[11px] font-medium mt-0.5 ${statusTextColor(booking.status)}`}>
                            {booking.status}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400 border-t border-zinc-800/80 pt-2.5">
                        <span className="inline-flex items-center gap-1 font-mono-num">
                          <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
                          {booking.date} · {booking.timeSlot}
                        </span>
                        <span className="text-zinc-600">·</span>
                        <span>{booking.locationType}</span>
                        {booking.address && (
                          <>
                            <span className="text-zinc-600">·</span>
                            <span className="truncate max-w-[260px]">{booking.address}</span>
                          </>
                        )}
                      </div>

                      {booking.notes && (
                        <p className="text-xs text-zinc-400 italic">&quot;{booking.notes}&quot;</p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {therapist && (
                          <button
                            type="button"
                            onClick={() => setChatTarget(therapist)}
                            className="px-3.5 min-h-[38px] bg-[#0a5c3a] hover:bg-[#0d7349] text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Chat</span>
                          </button>
                        )}
                        {booking.status === 'Imethibitishwa' && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                void handleBookingStatusChange(booking.id, 'Imekamilika')
                              }
                              className="px-3.5 min-h-[38px] bg-[#1f1f1f] hover:bg-[#2a2a2a] border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Kamilisha</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleBookingStatusChange(booking.id, 'Imeghairiwa')
                              }
                              className="px-3.5 min-h-[38px] bg-[#1f1f1f] hover:bg-red-950/50 border border-zinc-700 hover:border-red-500/40 text-zinc-300 hover:text-red-300 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Ghairi</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDeleteBooking(booking.id)}
                          className="px-3 min-h-[38px] text-zinc-500 hover:text-red-400 text-xs inline-flex items-center gap-1 cursor-pointer ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Futa</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* CHATS TAB */}
        {tab === 'chats' && (
          <div className="space-y-5 max-w-2xl">
            <BackButton onClick={() => setTab('home')} label="Rudi Nyumbani" />
            <div>
              <h1 className="font-serif-brand text-3xl font-semibold text-white">
                Mazungumzo
              </h1>
              <p className="text-sm text-zinc-400">
                Wasiliana moja kwa moja na wataalamu. Ujumbe wote unahifadhiwa na kufika live kwa mtoa huduma.
              </p>
            </div>

            <div className="divide-y divide-zinc-800 border border-[#2a2a2a] rounded-2xl overflow-hidden bg-[#1a1a1a]">
              {allTherapists.map((therapist) => {
                const existingConv = clientConversations.find(
                  (c) => c.therapistId === therapist.id
                );
                return (
                  <button
                    key={therapist.id}
                    type="button"
                    onClick={() => setChatTarget(therapist)}
                    className="w-full p-4 flex items-center gap-3.5 hover:bg-[#222222] transition text-left cursor-pointer"
                  >
                    <img
                      src={therapist.photo}
                      alt={therapist.name}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-full object-cover object-top border border-[#D4AF37]/40 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm font-semibold text-white truncate">
                          {therapist.name}
                        </h3>
                        <BadgeCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
                      </div>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        {existingConv
                          ? existingConv.lastMessage
                          : `${therapist.city} · ${therapist.specialties.join(', ')}`}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-[#D4AF37] shrink-0">
                      Fungua →
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-start gap-2.5 bg-[#161510] border border-[#D4AF37]/25 rounded-2xl p-4 text-xs text-zinc-300 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
              <p>
                Kwa usalama wako, mazungumzo yote ya MassaCare Tz ni ya kitaalamu pekee. Usitume namba ya simu, WhatsApp, PIN, OTP, au taarifa za kadi ya benki.
              </p>
            </div>
          </div>
        )}

        {/* PROFILE TAB */}
        {tab === 'profile' && (
          <div className="space-y-6 max-w-xl">
            <BackButton onClick={() => setTab('home')} label="Rudi Nyumbani" />
            <div>
              <h1 className="font-serif-brand text-3xl font-semibold text-white">
                Akaunti Yangu
              </h1>
              <p className="text-sm text-zinc-400">
                {profile.email || 'Akaunti iliyothibitishwa'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-[#1a1a1a] border border-zinc-800 rounded-xl p-3.5 text-center">
                <p className="font-mono-num text-xl font-bold text-[#D4AF37]">
                  {bookings.length}
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">Jumla ya Booking</p>
              </div>
              <div className="bg-[#1a1a1a] border border-zinc-800 rounded-xl p-3.5 text-center">
                <p className="font-mono-num text-xl font-bold text-emerald-400">
                  {activeBookingsCount}
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">Zinazokuja</p>
              </div>
              <div className="bg-[#1a1a1a] border border-zinc-800 rounded-xl p-3.5 text-center">
                <p className="font-mono-num text-xl font-bold text-white">
                  {bookings.filter((b) => b.status === 'Imekamilika').length}
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">Zilizokamilika</p>
              </div>
            </div>

            <form
              onSubmit={handleSaveProfile}
              className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl p-5 space-y-4"
            >
              <div className="space-y-1">
                <label className="block text-xs text-zinc-400">Jina kamili</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={60}
                  className="w-full min-h-[46px] px-3.5 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs text-zinc-400">Namba ya simu</label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="+255 7XX XXX XXX"
                  maxLength={24}
                  className="w-full min-h-[46px] px-3.5 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white font-mono-num"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs text-zinc-400">Mji wako</label>
                <select
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
                >
                  {visibleCities.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="w-full min-h-[48px] bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-60 text-[#0d0d0d] font-semibold text-sm rounded-xl transition cursor-pointer"
              >
                {savingProfile ? 'Inahifadhi...' : 'Hifadhi Mabadiliko'}
              </button>
            </form>

            <section className="bg-[#161616] border border-zinc-800 rounded-2xl p-5 space-y-2">
              <h2 className="text-sm font-semibold text-[#D4AF37] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" />
                <span>Usalama na Sera ya MassaCare Tz</span>
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Wataalamu wote hufuata maadili ya tiba ya mwili na usafi wa hali ya juu. Mkutano wa kwanza ufanyike Hotel / Lodge mliyokubaliana au ofisi rasmi ya mtoa huduma.
              </p>
            </section>

            <section className="bg-[#161616] border border-[#D4AF37]/30 rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#D4AF37]">
                Weka &amp; Shiriki MassaCare Tz
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Sakinisha app hii kwenye simu yako au mtumie rafiki link kwa WhatsApp, SMS au QR code.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <PWAInstallButton variant="card" label="Sakinisha kwenye Simu" />
                <ShareAppButton variant="primary" label="Shiriki App / QR" className="w-full py-3" />
              </div>
            </section>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleSwitchRole}
                className="w-full min-h-[46px] bg-[#1b1b1b] hover:bg-[#252525] border border-[#D4AF37]/40 text-[#D4AF37] text-sm font-medium rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Badili Jukumu (Mteja / Fundi / Admin)</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-[46px] border border-zinc-700 hover:border-red-500/50 hover:bg-red-950/30 text-zinc-300 hover:text-red-300 text-sm font-medium rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Ondoka kwenye Akaunti</span>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#111111]/95 backdrop-blur-md border-t border-zinc-800 grid grid-cols-4 h-16"
        aria-label="Urambazaji mkuu"
      >
        {navItems.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition cursor-pointer ${
                active ? 'text-[#D4AF37]' : 'text-zinc-400'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge && (
                <span className="absolute top-1.5 right-[24%] min-w-[16px] h-4 px-1 bg-[#D4AF37] text-[#0d0d0d] text-[10px] font-bold rounded-full flex items-center justify-center font-mono-num">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Modals & Drawers */}
      {bookingTarget && (
        <BookingModal
          therapist={bookingTarget.therapist}
          initialService={bookingTarget.service}
          defaultCity={profile.city}
          onClose={() => setBookingTarget(null)}
          onConfirm={handleConfirmBooking}
        />
      )}

      {chatTarget && (
        <ChatDrawer
          therapist={chatTarget}
          userId={profile.userId}
          userName={profile.name}
          onClose={() => setChatTarget(null)}
          onQuickBook={(therapist) => {
            setChatTarget(null);
            setBookingTarget({ therapist, service: therapist.services[0] });
          }}
          onChooseTime={(therapist) => {
            setChatTarget(null);
            setBookingTarget({ therapist });
          }}
          onNotify={showToast}
          adminPhoneDisplay={appConfig.adminPhoneDisplay}
        />
      )}

      {reviewsTarget && (
        <ReviewsModal
          therapist={reviewsTarget}
          userId={profile.userId}
          userName={profile.name}
          onClose={() => setReviewsTarget(null)}
        />
      )}

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] max-w-[90vw] bg-[#D4AF37] text-[#0d0d0d] text-xs sm:text-sm font-bold px-4 py-2.5 rounded-full shadow-xl text-center"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
