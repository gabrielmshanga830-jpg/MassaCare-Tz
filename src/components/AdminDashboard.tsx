import React, { useEffect, useState } from 'react';
import { CITIES, formatTsh, THERAPISTS } from '../data/therapists';
import {
  adminAssignProviderTherapistId,
  adminDeleteProviderProfile,
  adminReviewProviderProfile,
  deleteBooking,
  deleteConversationInDb,
  deleteReportInDb,
  deleteReviewInDb,
  listAllBookings,
  listAllProviderProfiles,
  listAllReports,
  listAllReviews,
  listAllUsers,
  listProviderPhotos,
  provisionProviderAccountByAdmin,
  saveAppConfig,
  sendConversationMessage,
  sendProviderPasswordReset,
  setUserBlockedStatus,
  subscribeAllBookingsForAdmin,
  subscribeAllConversationsForAdmin,
  subscribeAllProviderProfilesForAdmin,
  subscribeAllReportsForAdmin,
  subscribeAllReviewsForAdmin,
  subscribeAllUsersForAdmin,
  subscribeConversationMessages,
  updateBookingStatus,
  updateReportStatusInDb,
} from '../firebase';
import {
  ADMIN_EMAIL,
  ADMIN_REVIEW_THERAPIST_ID,
  AppConfig,
  Booking,
  BookingStatus,
  ChatMessage,
  Conversation,
  DEFAULT_APP_CONFIG,
  ProblemReport,
  ProviderPhoto,
  ProviderProfile,
  ReportStatus,
  Review,
  UserProfile,
} from '../types/massacare';
import { parseExtraServicesNote } from '../utils/providerMapper';
import {
  changeLocalAdminPasscode,
  createLocalAdminSessionToken,
} from '../utils/adminPasscode';
import {
  AlertTriangle,
  ArrowLeftRight,
  BadgeCheck,
  Ban,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  MessageSquare,
  Pencil,
  PhoneCall,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { BackButton } from './BackButton';
import { AdminReviewChat } from './AdminReviewChat';
import { AdminCmsPanel } from './AdminCmsPanel';
import { AdminProviderEditorModal } from './AdminProviderEditorModal';
import { ShareAppButton } from './ShareAppModal';

interface AdminDashboardProps {
  profile: UserProfile;
  isAuthorizedAdmin: boolean;
  adminToken: string;
  adminLockSource: 'env' | 'setup';
  onTokenRefreshed: (token: string) => void;
  onSwitchRole: () => void;
  onLogout: () => void;
  onNotify: (msg: string) => void;
  appConfig?: AppConfig;
  onAppConfigSaved?: (next: AppConfig) => void;
}

type AdminSection =
  | 'approvals'
  | 'reports'
  | 'feedback'
  | 'bookings'
  | 'users'
  | 'chats'
  | 'providers'
  | 'cms'
  | 'publish'
  | 'safety';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  profile,
  isAuthorizedAdmin,
  adminToken,
  adminLockSource,
  onTokenRefreshed,
  onSwitchRole,
  onLogout,
  onNotify,
  appConfig = DEFAULT_APP_CONFIG,
  onAppConfigSaved,
}) => {
  const [section, setSection] = useState<AdminSection>('approvals');
  const [editingProvider, setEditingProvider] = useState<'new' | ProviderProfile | null>(null);
  const [deletingProvider, setDeletingProvider] = useState<ProviderProfile | null>(null);
  const [deletingProviderBusy, setDeletingProviderBusy] = useState(false);
  const [loading, setLoading] = useState(isAuthorizedAdmin);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reports, setReports] = useState<ProblemReport[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [providerApps, setProviderApps] = useState<ProviderProfile[]>([]);
  const [approvalFilter, setApprovalFilter] = useState<'pending' | 'all' | 'approved' | 'rejected'>('pending');
  const [selectedApp, setSelectedApp] = useState<ProviderProfile | null>(null);
  const [selectedAppPhotos, setSelectedAppPhotos] = useState<ProviderPhoto[]>([]);
  const [loadingAppPhotos, setLoadingAppPhotos] = useState(false);
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const [convMessages, setConvMessages] = useState<ChatMessage[]>([]);
  const [adminReplyText, setAdminReplyText] = useState('');
  const [sendingAdminReply, setSendingAdminReply] = useState(false);

  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmNewPass, setConfirmNewPass] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  const [userFilter, setUserFilter] = useState<'all' | 'client' | 'therapist' | 'blocked'>('all');
  const [blockingTarget, setBlockingTarget] = useState<UserProfile | null>(null);
  const [blockReason, setBlockReason] = useState('');
  const [savingBlock, setSavingBlock] = useState(false);

  const [provName, setProvName] = useState('');
  const [provEmail, setProvEmail] = useState('');
  const [provPhone, setProvPhone] = useState('');
  const [provCity, setProvCity] = useState<string>(CITIES[0] || 'Dar es Salaam');
  const [provPass, setProvPass] = useState('');
  const [provLinkId, setProvLinkId] = useState('');
  const [showProvPass, setShowProvPass] = useState(false);
  const [creatingProv, setCreatingProv] = useState(false);
  const [provFormMsg, setProvFormMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [resettingUid, setResettingUid] = useState<string | null>(null);
  const [linkingTarget, setLinkingTarget] = useState<UserProfile | null>(null);
  const [linkingId, setLinkingId] = useState('');
  const [savingLink, setSavingLink] = useState(false);

  const [streamErrors, setStreamErrors] = useState<Record<string, string>>({});

  const loadAll = async () => {
    if (!isAuthorizedAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const results = await Promise.allSettled([
      listAllUsers(),
      listAllBookings(),
      listAllReports(),
      listAllReviews(),
      listAllProviderProfiles(),
    ]);
    const names = ['users', 'bookings', 'reports', 'reviews', 'providerProfiles'] as const;
    const nextErrors: Record<string, string> = {};
    if (results[0].status === 'fulfilled') setUsers(results[0].value);
    else nextErrors[names[0]] = results[0].reason?.message || 'ruhusa imekataliwa';
    if (results[1].status === 'fulfilled') setBookings(results[1].value);
    else nextErrors[names[1]] = results[1].reason?.message || 'ruhusa imekataliwa';
    if (results[2].status === 'fulfilled') setReports(results[2].value);
    else nextErrors[names[2]] = results[2].reason?.message || 'ruhusa imekataliwa';
    if (results[3].status === 'fulfilled') setReviews(results[3].value);
    else nextErrors[names[3]] = results[3].reason?.message || 'ruhusa imekataliwa';
    if (results[4].status === 'fulfilled') setProviderApps(results[4].value);
    else nextErrors[names[4]] = results[4].reason?.message || 'ruhusa imekataliwa';

    setStreamErrors((prev) => {
      const merged = { ...prev };
      names.forEach((n) => {
        if (nextErrors[n]) merged[n] = nextErrors[n];
        else delete merged[n];
      });
      return merged;
    });

    if (Object.keys(nextErrors).length > 0) {
      onNotify(`Baadhi ya collections zimeshindwa: ${Object.keys(nextErrors).join(', ')}`);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!isAuthorizedAdmin) {
      setLoading(false);
      setStreamErrors({});
      return;
    }
    setLoading(true);
    setStreamErrors({});
    const pending = new Set([
      'users',
      'bookings',
      'reports',
      'reviews',
      'providerProfiles',
      'conversations',
    ]);
    const markSettled = (name: string) => {
      pending.delete(name);
      if (pending.size === 0) setLoading(false);
    };
    const clearSubError = (name: string) => {
      setStreamErrors((prev) => {
        if (!(name in prev)) return prev;
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    };
    const handleSubError = (name: string, err: Error) => {
      console.error(`Admin ${name} stream error:`, err);
      setStreamErrors((prev) => ({
        ...prev,
        [name]: err.message || 'ruhusa imekataliwa',
      }));
      markSettled(name);
    };

    const unsubs = [
      subscribeAllUsersForAdmin(
        (list) => {
          setUsers(list);
          clearSubError('users');
          markSettled('users');
        },
        (err) => handleSubError('users', err)
      ),
      subscribeAllBookingsForAdmin(
        (list) => {
          setBookings(list);
          clearSubError('bookings');
          markSettled('bookings');
        },
        (err) => handleSubError('bookings', err)
      ),
      subscribeAllReportsForAdmin(
        (list) => {
          setReports(list);
          clearSubError('reports');
          markSettled('reports');
        },
        (err) => handleSubError('reports', err)
      ),
      subscribeAllReviewsForAdmin(
        (list) => {
          setReviews(list);
          clearSubError('reviews');
          markSettled('reviews');
        },
        (err) => handleSubError('reviews', err)
      ),
      subscribeAllProviderProfilesForAdmin(
        (list) => {
          setProviderApps(list);
          clearSubError('providerProfiles');
          markSettled('providerProfiles');
        },
        (err) => handleSubError('providerProfiles', err)
      ),
      subscribeAllConversationsForAdmin(
        (list) => {
          setConversations(list);
          clearSubError('conversations');
          markSettled('conversations');
        },
        (err) => handleSubError('conversations', err)
      ),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [isAuthorizedAdmin]);

  // Load full gallery photos when Admin opens a provider application
  useEffect(() => {
    if (!selectedApp || !isAuthorizedAdmin) {
      setSelectedAppPhotos([]);
      setReviewNote('');
      return;
    }
    setReviewNote(selectedApp.adminNote || '');
    let active = true;
    const loadPhotos = async () => {
      setLoadingAppPhotos(true);
      try {
        const list = await listProviderPhotos(selectedApp.userId);
        if (active) setSelectedAppPhotos(list);
      } finally {
        if (active) setLoadingAppPhotos(false);
      }
    };
    void loadPhotos();
    return () => {
      active = false;
    };
  }, [selectedApp, isAuthorizedAdmin]);

  useEffect(() => {
    if (!selectedConv || !isAuthorizedAdmin) {
      setConvMessages([]);
      return;
    }
    const unsub = subscribeConversationMessages(
      selectedConv.conversationId,
      (msgs) => setConvMessages(msgs)
    );
    return () => unsub();
  }, [selectedConv, isAuthorizedAdmin]);

  const handleReportStatus = async (id: string, status: ReportStatus) => {
    try {
      await updateReportStatusInDb(id, status);
      setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      onNotify(`Ripoti imewekwa: ${status}`);
    } catch {
      onNotify('Imeshindikana kubadili hali ya ripoti.');
    }
  };

  const handleDeleteReport = async (id: string) => {
    try {
      await deleteReportInDb(id);
      setReports((prev) => prev.filter((r) => r.id !== id));
      onNotify('Ripoti imefutwa.');
    } catch {
      onNotify('Imeshindikana kufuta ripoti.');
    }
  };

  const handleDeleteReview = async (id: string) => {
    try {
      await deleteReviewInDb(id);
      setReviews((prev) => prev.filter((r) => r.id !== id));
      onNotify('Feedback imefutwa.');
    } catch {
      onNotify('Imeshindikana kufuta feedback.');
    }
  };

  const handleBookingStatus = async (id: string, status: BookingStatus) => {
    try {
      await updateBookingStatus(id, status);
      setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
      onNotify(`Booking imewekwa: ${status}`);
    } catch {
      onNotify('Imeshindikana kubadili booking.');
    }
  };

  const handleDeleteBooking = async (id: string) => {
    try {
      await deleteBooking(id);
      setBookings((prev) => prev.filter((b) => b.id !== id));
      onNotify('Booking imefutwa.');
    } catch {
      onNotify('Imeshindikana kufuta booking.');
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    try {
      await deleteConversationInDb(convId);
      setConversations((prev) => prev.filter((c) => c.conversationId !== convId));
      if (selectedConv?.conversationId === convId) {
        setSelectedConv(null);
      }
      onNotify('Mazungumzo yamefutwa.');
    } catch {
      onNotify('Imeshindikana kufuta mazungumzo.');
    }
  };

  const handleConfirmDeleteProvider = async () => {
    if (!deletingProvider) return;
    setDeletingProviderBusy(true);
    try {
      await adminDeleteProviderProfile(deletingProvider.userId);
      setProviderApps((prev) =>
        prev.filter((p) => p.userId !== deletingProvider.userId)
      );
      if (selectedApp?.userId === deletingProvider.userId) {
        setSelectedApp(null);
      }
      onNotify(`${deletingProvider.name} amefutwa.`);
      setDeletingProvider(null);
    } catch {
      onNotify('Imeshindikana kufuta mtaalamu huyu.');
    } finally {
      setDeletingProviderBusy(false);
    }
  };

  const hiddenFeaturedSet = new Set(
    appConfig.hiddenFeaturedIds
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const citiesList = appConfig.citiesText
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const handleToggleFeaturedHidden = async (id: string, name: string) => {
    const nextSet = new Set(hiddenFeaturedSet);
    const willHide = !nextSet.has(id);
    if (willHide) {
      nextSet.add(id);
    } else {
      nextSet.delete(id);
    }
    const nextConfig: AppConfig = {
      ...appConfig,
      hiddenFeaturedIds: Array.from(nextSet).join(', '),
      updatedAtMs: Date.now(),
    };
    try {
      await saveAppConfig(nextConfig);
      onAppConfigSaved?.(nextConfig);
      onNotify(
        willHide
          ? `${name} amefichwa kwa wateja.`
          : `${name} amerudishwa na anaonekana LIVE kwa wateja.`
      );
    } catch {
      onNotify('Imeshindikana kubadili hali ya mtaalamu.');
    }
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPass.trim()) {
      onNotify('Tafadhali weka password ya sasa.');
      return;
    }
    if (newPass.trim().length < 6) {
      onNotify('Password mpya lazima iwe na angalau herufi au tarakimu 6.');
      return;
    }
    if (newPass !== confirmNewPass) {
      onNotify('Password mpya hazifanani.');
      return;
    }
    setChangingPass(true);
    try {
      const result = await changeLocalAdminPasscode(currentPass, newPass);
      if (!result.ok) {
        onNotify(result.error || 'Imeshindikana kubadili password ya Admin.');
        return;
      }
      onTokenRefreshed(createLocalAdminSessionToken());
      setCurrentPass('');
      setNewPass('');
      setConfirmNewPass('');
      onNotify('Password ya Admin imebadilishwa na kuhifadhiwa!');
    } finally {
      setChangingPass(false);
    }
  };

  const blockedUsersCount = users.filter((u) => u.blocked).length;
  const filteredUsers = users.filter((u) => {
    if (userFilter === 'blocked') return Boolean(u.blocked);
    if (userFilter === 'client') return u.role === 'client';
    if (userFilter === 'therapist') return u.role === 'therapist';
    return true;
  });

  const handleConfirmBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockingTarget) return;
    setSavingBlock(true);
    try {
      const reason = blockReason.trim() || 'Ukiukwaji wa sheria za usalama za MassaCare Tz.';
      await setUserBlockedStatus(blockingTarget.userId, true, reason);
      setUsers((prev) =>
        prev.map((u) =>
          u.userId === blockingTarget.userId
            ? { ...u, blocked: true, blockedReason: reason, blockedAt: Date.now() }
            : u
        )
      );
      onNotify(`${blockingTarget.name} amezuiwa (Blocked).`);
      setBlockingTarget(null);
      setBlockReason('');
    } catch {
      onNotify('Imeshindikana kumzuia mtumiaji huyu.');
    } finally {
      setSavingBlock(false);
    }
  };

  const handleUnblockUser = async (target: UserProfile) => {
    try {
      await setUserBlockedStatus(target.userId, false, '');
      setUsers((prev) =>
        prev.map((u) =>
          u.userId === target.userId
            ? { ...u, blocked: false, blockedReason: '' }
            : u
        )
      );
      onNotify(`${target.name} amefunguliwa (Unblocked).`);
    } catch {
      onNotify('Imeshindikana kumfungulia mtumiaji huyu.');
    }
  };

  const handleCreateProviderAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setProvFormMsg(null);
    if (provName.trim().length < 2) {
      setProvFormMsg({ ok: false, text: 'Weka jina kamili la fundi.' });
      return;
    }
    if (!provEmail.trim().includes('@')) {
      setProvFormMsg({ ok: false, text: 'Weka barua pepe sahihi (mf. eva@massacare.co.tz).' });
      return;
    }
    if (provPass.length < 6) {
      setProvFormMsg({ ok: false, text: 'Password lazima iwe na angalau herufi 6.' });
      return;
    }
    setCreatingProv(true);
    try {
      const created = await provisionProviderAccountByAdmin({
        name: provName,
        email: provEmail,
        phone: provPhone,
        city: provCity,
        password: provPass,
        linkedTherapistId: provLinkId.trim() || undefined,
      });
      setProvFormMsg({
        ok: true,
        text: `Akaunti ya ${created.email} imeundwa! ID: ${created.therapistId}. Fundi anaweza kuingia kwa barua pepe na password hii.`,
      });
      setProvName('');
      setProvEmail('');
      setProvPhone('');
      setProvPass('');
      setProvLinkId('');
      onNotify(`Akaunti ya fundi ${created.email} imeundwa.`);
    } catch (err: any) {
      const code = String(err?.code || '');
      const msg =
        code === 'auth/email-already-in-use'
          ? 'Barua pepe hii tayari inatumika. Tumia kitufe cha Reset Password kwenye orodha.'
          : code === 'auth/invalid-email'
          ? 'Barua pepe si sahihi.'
          : code === 'auth/weak-password'
          ? 'Password ni dhaifu. Tumia angalau herufi 6.'
          : err?.message || 'Imeshindikana kuunda akaunti ya fundi.';
      setProvFormMsg({ ok: false, text: msg });
    } finally {
      setCreatingProv(false);
    }
  };

  const handleSendProviderReset = async (target: UserProfile) => {
    if (!target.email) {
      onNotify('Fundi huyu hana barua pepe iliyosajiliwa.');
      return;
    }
    setResettingUid(target.userId);
    try {
      await sendProviderPasswordReset(target.email);
      onNotify(`Kiungo cha kubadili password kimetumwa kwa ${target.email}.`);
    } catch {
      onNotify('Imeshindikana kutuma kiungo cha kubadili password.');
    } finally {
      setResettingUid(null);
    }
  };

  const handleSaveProviderLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkingTarget) return;
    const cleanId = linkingId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    if (!cleanId) {
      onNotify('Weka ID sahihi ya fundi.');
      return;
    }
    setSavingLink(true);
    try {
      await adminAssignProviderTherapistId(linkingTarget.userId, cleanId);
      setUsers((prev) =>
        prev.map((u) =>
          u.userId === linkingTarget.userId ? { ...u, therapistId: cleanId } : u
        )
      );
      onNotify(`ID ya ${linkingTarget.name} imesasishwa kuwa: ${cleanId}.`);
      setLinkingTarget(null);
      setLinkingId('');
    } catch {
      onNotify('Imeshindikana kubadili ID ya fundi.');
    } finally {
      setSavingLink(false);
    }
  };

  const pendingAppsCount = providerApps.filter((p) => p.status === 'pending').length;
  const approvedCommunityProviders = providerApps.filter((p) => p.status === 'approved');
  const filteredApps = providerApps.filter((p) => {
    if (approvalFilter === 'all') return true;
    return p.status === approvalFilter;
  });

  const handleReviewDecision = async (
    target: ProviderProfile,
    decision: 'approved' | 'rejected' | 'pending'
  ) => {
    setSavingReview(true);
    try {
      await adminReviewProviderProfile(
        target.userId,
        target.name,
        decision,
        reviewNote
      );
      const updated: ProviderProfile = {
        ...target,
        status: decision,
        verified: decision === 'approved',
        adminNote: reviewNote.trim(),
        approvedAtMs: decision === 'approved' ? Date.now() : target.approvedAtMs,
        updatedAtMs: Date.now(),
      };
      setProviderApps((prev) =>
        prev.map((p) => (p.userId === target.userId ? updated : p))
      );
      setSelectedApp(updated);
      onNotify(
        decision === 'approved'
          ? `${target.name} amethibitishwa (Approved) na sasa yuko LIVE kwa wateja!`
          : decision === 'rejected'
            ? `Maombi ya ${target.name} yamerudishwa kwa marekebisho.`
            : `${target.name} amerudishwa kwenye uhakiki.`
      );
    } catch {
      onNotify('Imeshindikana kuhifadhi uamuzi wa uhakiki.');
    } finally {
      setSavingReview(false);
    }
  };

  const handleSendAdminChatReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = adminReplyText.trim();
    if (!clean || !selectedConv || sendingAdminReply) return;
    setSendingAdminReply(true);
    setAdminReplyText('');
    try {
      await sendConversationMessage({
        conversationId: selectedConv.conversationId,
        senderId: profile.userId,
        senderName: 'Admin MassaCare Tz',
        role: 'therapist',
        text: clean,
      });
    } catch {
      onNotify('Imeshindikana kutuma ujumbe.');
      setAdminReplyText(clean);
    } finally {
      setSendingAdminReply(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0d0d0d] text-zinc-100 pb-14">
      <header className="sticky top-0 z-40 bg-[#0d0d0d]/95 backdrop-blur-md border-b border-red-600/40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BackButton
              onClick={() => {
                if (zoomPhotoUrl) {
                  setZoomPhotoUrl(null);
                } else if (selectedApp) {
                  setSelectedApp(null);
                } else if (selectedConv) {
                  setSelectedConv(null);
                } else if (section !== 'approvals') {
                  setSection('approvals');
                } else {
                  onSwitchRole();
                }
              }}
              label="Rudi"
            />
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-red-400 font-semibold">
                Admin / Mmiliki · {ADMIN_EMAIL}
              </p>
              <h1 className="font-serif-brand text-2xl font-semibold text-white leading-none">
                Massa<span className="text-[#D4AF37]">Care</span> Tz
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ShareAppButton variant="compact" label="Shiriki" />
            <button
              type="button"
              onClick={() => void loadAll()}
              className="px-3 min-h-[38px] bg-[#1b1b1b] hover:bg-[#252525] border border-zinc-700 text-xs text-zinc-200 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              aria-label="Onyesha upya"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#D4AF37] ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Onyesha Upya</span>
            </button>
            <button
              type="button"
              onClick={onSwitchRole}
              className="px-3 min-h-[38px] bg-[#1b1b1b] hover:bg-[#252525] border border-zinc-700 text-xs font-medium text-zinc-200 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span className="hidden sm:inline">Badili Jukumu</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-3 min-h-[38px] border border-zinc-800 hover:border-red-500/40 text-xs text-zinc-400 hover:text-red-300 rounded-xl inline-flex items-center cursor-pointer"
              aria-label="Ondoka"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
          <button
            type="button"
            onClick={() => setSection('approvals')}
            className="bg-[#1a1a1a] border border-[#D4AF37]/50 hover:border-[#D4AF37] rounded-xl p-4 text-center cursor-pointer transition"
          >
            <p className={`font-mono-num font-bold text-[#D4AF37] ${!isAuthorizedAdmin || streamErrors.providerProfiles ? 'text-xs leading-8' : 'text-2xl'}`}>
              {!isAuthorizedAdmin ? 'Ingia kwanza' : streamErrors.providerProfiles ? 'Hitilafu' : pendingAppsCount}
            </p>
            <p className="text-[11px] text-zinc-300 mt-0.5">Maombi Mapya</p>
          </button>
          <div className="bg-[#1a1a1a] border border-red-600/35 rounded-xl p-4 text-center">
            <p className={`font-mono-num font-bold text-red-400 ${!isAuthorizedAdmin || streamErrors.reports ? 'text-xs leading-8' : 'text-2xl'}`}>
              {!isAuthorizedAdmin ? 'Ingia kwanza' : streamErrors.reports ? 'Hitilafu' : reports.length}
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">Ripoti</p>
          </div>
          <div className="bg-[#1a1a1a] border border-[#D4AF37]/30 rounded-xl p-4 text-center">
            <p className={`font-mono-num font-bold text-[#D4AF37] ${!isAuthorizedAdmin || streamErrors.reviews ? 'text-xs leading-8' : 'text-2xl'}`}>
              {!isAuthorizedAdmin ? 'Ingia kwanza' : streamErrors.reviews ? 'Hitilafu' : reviews.length}
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">Feedback</p>
          </div>
          <div className="bg-[#1a1a1a] border border-zinc-800 rounded-xl p-4 text-center">
            <p className={`font-mono-num font-bold text-emerald-400 ${!isAuthorizedAdmin || streamErrors.bookings ? 'text-xs leading-8' : 'text-2xl'}`}>
              {!isAuthorizedAdmin ? 'Ingia kwanza' : streamErrors.bookings ? 'Hitilafu' : bookings.length}
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">Booking Zote</p>
          </div>
          <div className="bg-[#1a1a1a] border border-zinc-800 rounded-xl p-4 text-center">
            <p className={`font-mono-num font-bold text-white ${!isAuthorizedAdmin || streamErrors.users ? 'text-xs leading-8' : 'text-2xl'}`}>
              {!isAuthorizedAdmin ? 'Ingia kwanza' : streamErrors.users ? 'Hitilafu' : users.length}
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">Watumiaji</p>
          </div>
          <div className="bg-[#1a1a1a] border border-zinc-800 rounded-xl p-4 text-center">
            <p className={`font-mono-num font-bold text-[#ffcc00] ${!isAuthorizedAdmin || streamErrors.conversations ? 'text-xs leading-8' : 'text-2xl'}`}>
              {!isAuthorizedAdmin ? 'Ingia kwanza' : streamErrors.conversations ? 'Hitilafu' : conversations.length}
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">Mazungumzo</p>
          </div>
        </div>

        {!isAuthorizedAdmin && (
          <div className="bg-amber-950/35 border border-amber-500/35 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-amber-100 leading-relaxed">
            <Lock className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
            <p>
              Ingia kwanza kwa Google (<strong className="text-white">{ADMIN_EMAIL}</strong>) kwenye
              ukurasa wa Admin ili data zote live zionekane.
            </p>
          </div>
        )}

        {isAuthorizedAdmin && Object.keys(streamErrors).length > 0 && (
          <div className="bg-red-950/45 border border-red-500/45 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-red-100 leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-white">
                Hitilafu ya kusoma data live kutoka Firestore:
              </p>
              {Object.entries(streamErrors).map(([colName, msg]) => (
                <p key={colName}>
                  <code className="text-red-200">{colName}</code>: {msg}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar border-b border-zinc-800">
          {(
            [
              {
                id: 'approvals',
                label: `Maombi ya Wataalamu (${!isAuthorizedAdmin ? 'Ingia kwanza' : streamErrors.providerProfiles ? 'Hitilafu' : pendingAppsCount})`,
              },
              {
                id: 'reports',
                label: `Ripoti (${!isAuthorizedAdmin ? 'Ingia kwanza' : streamErrors.reports ? 'Hitilafu' : reports.length})`,
              },
              {
                id: 'feedback',
                label: `Feedback (${!isAuthorizedAdmin ? 'Ingia kwanza' : streamErrors.reviews ? 'Hitilafu' : reviews.length})`,
              },
              {
                id: 'bookings',
                label: `Booking (${!isAuthorizedAdmin ? 'Ingia kwanza' : streamErrors.bookings ? 'Hitilafu' : bookings.length})`,
              },
              {
                id: 'users',
                label: `Watumiaji (${!isAuthorizedAdmin ? 'Ingia kwanza' : streamErrors.users ? 'Hitilafu' : users.length})`,
              },
              {
                id: 'chats',
                label: `Chat (${!isAuthorizedAdmin ? 'Ingia kwanza' : streamErrors.conversations ? 'Hitilafu' : conversations.length})`,
              },
              { id: 'providers', label: 'Wataalamu' },
              { id: 'cms', label: 'Hariri App' },
              { id: 'publish', label: 'Shiriki & Play Store' },
              { id: 'safety', label: 'Dharura' },
            ] as { id: AdminSection; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`whitespace-nowrap px-3.5 min-h-[42px] text-xs font-medium border-b-2 transition cursor-pointer ${
                section === item.id
                  ? 'border-red-500 text-red-400'
                  : 'border-transparent text-zinc-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* PROVIDER APPLICATIONS & APPROVALS */}
        {section === 'approvals' && (
          <div className="space-y-4">
            {selectedApp ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <BackButton
                    onClick={() => setSelectedApp(null)}
                    label="Rudi Maombi"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingProvider(selectedApp)}
                      className="px-3 min-h-[34px] bg-[#1f1f1f] hover:bg-[#2a2a2a] border border-[#D4AF37]/50 text-[#D4AF37] text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Hariri</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingProvider(selectedApp)}
                      className="px-3 min-h-[34px] bg-red-950/60 hover:bg-red-900/70 border border-red-500/50 text-red-200 text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Futa</span>
                    </button>
                    <span
                      className={`px-3 py-1 text-xs font-bold uppercase tracking-wider rounded-lg ${
                        selectedApp.status === 'approved'
                          ? 'bg-emerald-700 text-white'
                          : selectedApp.status === 'pending'
                            ? 'bg-[#D4AF37] text-[#0d0d0d]'
                            : selectedApp.status === 'rejected'
                              ? 'bg-red-700 text-white'
                              : 'bg-zinc-700 text-zinc-200'
                      }`}
                    >
                      {selectedApp.status === 'approved'
                        ? 'IMETHIBITISHWA (LIVE)'
                        : selectedApp.status === 'pending'
                          ? 'INASUBIRI UHAKIKI'
                          : selectedApp.status === 'rejected'
                            ? 'IMERUDISHWA'
                            : 'RASIMU'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Left: Provider details & photos */}
                  <div className="lg:col-span-6 space-y-4">
                    <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-5 space-y-3">
                      <div className="flex items-start gap-3">
                        {selectedApp.coverPhoto ? (
                          <img
                            src={selectedApp.coverPhoto}
                            alt={selectedApp.name}
                            onClick={() => setZoomPhotoUrl(selectedApp.coverPhoto)}
                            className="w-16 h-16 rounded-xl object-cover object-top border border-[#D4AF37]/50 cursor-pointer shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-500 text-xs shrink-0">
                            Hana
                          </div>
                        )}
                        <div className="min-w-0">
                          <h2 className="font-serif-brand text-2xl font-semibold text-white">
                            {selectedApp.name}
                          </h2>
                          <p className="text-xs text-[#D4AF37]">{selectedApp.title}</p>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            {selectedApp.area}, {selectedApp.city} · Uzoefu miaka{' '}
                            {selectedApp.experienceYears}
                          </p>
                          {(() => {
                            const acct = users.find((u) => u.userId === selectedApp.userId);
                            if (!acct) return null;
                            return (
                              <p className="text-[11px] text-emerald-300 font-mono-num mt-1">
                                Simu (Siri): {acct.phone || '—'} · {acct.email || 'Akaunti ya simu'}
                              </p>
                            );
                          })()}
                        </div>
                      </div>

                      <p className="text-xs text-zinc-200 leading-relaxed whitespace-pre-wrap">
                        {selectedApp.bio}
                      </p>

                      <div className="grid grid-cols-2 gap-2 text-xs text-zinc-300 border-t border-zinc-800 pt-3">
                        <p>
                          <span className="text-zinc-500 block text-[10px]">Lugha</span>
                          {selectedApp.languages}
                        </p>
                        <p>
                          <span className="text-zinc-500 block text-[10px]">Utaalamu</span>
                          {selectedApp.specialties.join(', ')}
                        </p>
                        <p>
                          <span className="text-zinc-500 block text-[10px]">Ofisi / Studio</span>
                          {selectedApp.studioAvailable
                            ? selectedApp.studioAddress || 'Ndiyo (Anayo ofisi)'
                            : 'Hapana'}
                        </p>
                        <p>
                          <span className="text-zinc-500 block text-[10px]">Huduma Nje/Hotel</span>
                          {selectedApp.homeService ? 'Ndiyo' : 'Hapana'}
                        </p>
                      </div>

                      <div className="border-t border-zinc-800 pt-3 space-y-1.5">
                        <p className="text-[11px] font-semibold text-[#D4AF37]">
                          Huduma & Bei Zake
                        </p>
                        <div className="flex items-center justify-between text-xs bg-[#121212] rounded-lg px-3 py-2">
                          <span>
                            {selectedApp.primaryServiceName} ({selectedApp.durationMin} dk)
                          </span>
                          <span className="font-mono-num font-bold text-[#D4AF37]">
                            {formatTsh(selectedApp.priceFromTsh)}
                          </span>
                        </div>
                        {parseExtraServicesNote(selectedApp.extraServicesNote).map(
                          (svc, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between text-xs bg-[#121212] rounded-lg px-3 py-2"
                            >
                              <span>
                                {svc.name} · {svc.specialty} ({svc.durationMin} dk)
                              </span>
                              <span className="font-mono-num font-bold text-[#D4AF37]">
                                {formatTsh(svc.priceTsh)}
                              </span>
                            </div>
                          )
                        )}
                      </div>
                    </div>

                    {/* Uploaded Gallery Photos */}
                    <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-4 space-y-3">
                      <p className="text-xs font-semibold text-white">
                        Picha Alizopakia ({selectedAppPhotos.length})
                      </p>
                      {loadingAppPhotos ? (
                        <p className="text-xs text-zinc-500 py-4 text-center">Inapakia picha...</p>
                      ) : selectedAppPhotos.length === 0 ? (
                        <p className="text-xs text-zinc-400">
                          Hajapakia picha za ziada.
                        </p>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                          {selectedAppPhotos.map((ph) => (
                            <button
                              key={ph.id}
                              type="button"
                              onClick={() => setZoomPhotoUrl(ph.dataUrl)}
                              className="group relative aspect-square rounded-xl overflow-hidden border border-zinc-700 hover:border-[#D4AF37] cursor-pointer"
                            >
                              <img
                                src={ph.dataUrl}
                                alt={ph.caption || selectedApp.name}
                                className="w-full h-full object-cover object-top"
                              />
                              {ph.isCover && (
                                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 bg-[#D4AF37] text-[#0d0d0d] text-[9px] font-bold rounded">
                                  KUU
                                </span>
                              )}
                              {ph.caption && (
                                <span className="absolute inset-x-0 bottom-0 bg-black/75 text-[10px] text-zinc-200 px-1.5 py-1 truncate">
                                  {ph.caption}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Admin Decision Box */}
                    <div className="bg-[#1a1a1a] border border-[#D4AF37]/40 rounded-2xl p-4 space-y-3">
                      <p className="text-sm font-bold text-white">
                        Uamuzi wa Admin (Approve / Rudisha)
                      </p>
                      <textarea
                        value={reviewNote}
                        onChange={(e) => setReviewNote(e.target.value)}
                        rows={2}
                        maxLength={380}
                        placeholder="Andika ujumbe au sababu kwa mtoa huduma (hiari)..."
                        className="w-full p-3 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white placeholder:text-zinc-500 resize-none"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={savingReview}
                          onClick={() => void handleReviewDecision(selectedApp, 'approved')}
                          className="flex-1 min-h-[44px] px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-xs rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Thibitisha (Approve)</span>
                        </button>
                        <button
                          type="button"
                          disabled={savingReview}
                          onClick={() => void handleReviewDecision(selectedApp, 'rejected')}
                          className="flex-1 min-h-[44px] px-4 bg-red-700 hover:bg-red-600 disabled:opacity-60 text-white font-bold text-xs rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Rudisha / Kataa</span>
                        </button>
                      </div>
                      {selectedApp.status === 'approved' && (
                        <button
                          type="button"
                          disabled={savingReview}
                          onClick={() => void handleReviewDecision(selectedApp, 'pending')}
                          className="w-full min-h-[38px] bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium rounded-xl cursor-pointer"
                        >
                          Sitisha & Rudisha kwenye Uhakiki
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Right: Live Admin <-> Provider Chat */}
                  <div className="lg:col-span-6">
                    <AdminReviewChat
                      providerUserId={selectedApp.userId}
                      providerName={selectedApp.name}
                      currentUserId={profile.userId}
                      currentUserName="Admin MassaCare Tz"
                      viewerRole="admin"
                      onNotify={onNotify}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'pending', label: `Inasubiri (${pendingAppsCount})` },
                        { id: 'all', label: `Wote (${providerApps.length})` },
                        {
                          id: 'approved',
                          label: `Waliothibitishwa (${approvedCommunityProviders.length})`,
                        },
                        {
                          id: 'rejected',
                          label: `Waliorudishwa (${providerApps.filter((p) => p.status === 'rejected').length})`,
                        },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setApprovalFilter(f.id)}
                        className={`px-3 min-h-[34px] text-[11px] font-semibold rounded-lg border cursor-pointer ${
                          approvalFilter === f.id
                            ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0d0d0d]'
                            : 'bg-[#1a1a1a] border-zinc-700 text-zinc-300'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingProvider('new')}
                    className="px-3.5 min-h-[36px] bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Ongeza Mtaalamu</span>
                  </button>
                </div>

                {filteredApps.length === 0 ? (
                  <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-8 text-center space-y-2">
                    <Clock className="w-7 h-7 text-zinc-500 mx-auto" />
                    <p className="text-sm text-zinc-300">
                      {approvalFilter === 'pending'
                        ? 'Hakuna maombi mapya ya watoa huduma yanayosubiri uhakiki.'
                        : 'Hakuna watoa huduma katika kichujio hiki bado.'}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredApps.map((app) => (
                      <div
                        key={app.userId}
                        className="bg-[#1a1a1a] border border-zinc-800 hover:border-[#D4AF37]/50 rounded-2xl p-4 space-y-3 transition"
                      >
                        <div className="flex items-start gap-3">
                          {app.coverPhoto ? (
                            <img
                              src={app.coverPhoto}
                              alt={app.name}
                              className="w-16 h-16 rounded-xl object-cover object-top border border-[#D4AF37]/40 shrink-0"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-500 text-xs shrink-0">
                              Hana
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-bold text-white truncate">
                                {app.name}
                              </p>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                                  app.status === 'approved'
                                    ? 'bg-emerald-700 text-white'
                                    : app.status === 'pending'
                                      ? 'bg-[#D4AF37] text-[#0d0d0d]'
                                      : app.status === 'rejected'
                                        ? 'bg-red-700 text-white'
                                        : 'bg-zinc-700 text-zinc-200'
                                }`}
                              >
                                {app.status === 'approved'
                                  ? 'LIVE'
                                  : app.status === 'pending'
                                    ? 'INASUBIRI'
                                    : app.status === 'rejected'
                                      ? 'IMERUDISHWA'
                                      : 'RASIMU'}
                              </span>
                            </div>
                            <p className="text-xs text-[#D4AF37] truncate">{app.title}</p>
                            <p className="text-[11px] text-zinc-400">
                              {app.area}, {app.city} · Picha: {app.photoCount} ·{' '}
                              {formatTsh(app.priceFromTsh)}
                            </p>
                          </div>
                        </div>

                        <p className="text-xs text-zinc-300 line-clamp-2">{app.bio}</p>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedApp(app)}
                            className="flex-1 min-h-[40px] bg-[#D4AF37] hover:bg-[#e1be4e] text-[#0d0d0d] font-bold text-xs rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Kagua &amp; Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingProvider(app)}
                            className="min-h-[40px] px-3 bg-[#242424] hover:bg-[#2f2f2f] border border-zinc-700 text-zinc-200 text-xs font-semibold rounded-xl inline-flex items-center gap-1 cursor-pointer"
                            aria-label="Hariri"
                          >
                            <Pencil className="w-3.5 h-3.5 text-[#D4AF37]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingProvider(app)}
                            className="min-h-[40px] px-3 bg-red-950/50 hover:bg-red-900/60 border border-red-600/40 text-red-300 text-xs font-semibold rounded-xl inline-flex items-center gap-1 cursor-pointer"
                            aria-label="Futa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* REPORTS */}
        {section === 'reports' && (
          <div className="space-y-3">
            {reports.length === 0 ? (
              <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-8 text-center space-y-2">
                <AlertTriangle className="w-7 h-7 text-zinc-500 mx-auto" />
                <p className="text-sm text-zinc-300">Hakuna ripoti ya tatizo iliyotumwa bado.</p>
              </div>
            ) : (
              reports.map((report) => (
                <div
                  key={report.id}
                  className="bg-[#1a1a1a] border border-red-600/35 rounded-2xl p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-red-300">{report.category}</p>
                      <p className="text-xs text-zinc-400">
                        Kutoka: {report.reporterName} · Dhidi ya: {report.therapistName}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-[#D4AF37]">
                      {report.status}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-200 leading-relaxed">{report.details}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(['Imepokelewa', 'Inashughulikiwa', 'Imetatuliwa'] as ReportStatus[]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => void handleReportStatus(report.id, st)}
                          className={`px-3 min-h-[34px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                            report.status === st
                              ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0d0d0d]'
                              : 'bg-[#121212] border-zinc-700 text-zinc-200 hover:bg-[#222222]'
                          }`}
                        >
                          {st}
                        </button>
                      )
                    )}
                    {(() => {
                      const reporterUser = users.find((u) => u.userId === report.userId);
                      if (!reporterUser || reporterUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
                        return null;
                      }
                      return reporterUser.blocked ? (
                        <button
                          type="button"
                          onClick={() => void handleUnblockUser(reporterUser)}
                          className="px-3 min-h-[34px] text-[11px] font-semibold text-emerald-300 bg-emerald-950/50 border border-emerald-500/40 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Fungua Mripoti</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setBlockingTarget(reporterUser);
                            setBlockReason(`Kutokana na ripoti: ${report.category}`);
                          }}
                          className="px-3 min-h-[34px] text-[11px] font-semibold text-red-200 bg-red-950/60 border border-red-500/50 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Block Mripoti</span>
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => void handleDeleteReport(report.id)}
                      className="px-3 min-h-[34px] text-[11px] text-red-400 hover:bg-red-950/40 rounded-lg inline-flex items-center gap-1 cursor-pointer ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Futa</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* FEEDBACK / REVIEWS */}
        {section === 'feedback' && (
          <div className="space-y-3">
            <BackButton onClick={() => setSection('reports')} label="Rudi Ripoti" />
            {reviews.length === 0 ? (
              <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-300">
                Bado hakuna feedback yoyote kwenye database.
              </div>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-4 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">{rev.authorName}</span>
                      <span className="inline-flex items-center gap-1 text-xs text-[#ffcc00] font-mono-num">
                        <Star className="w-3.5 h-3.5 fill-[#ffcc00]" />
                        {rev.rating}.0
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300">{rev.comment}</p>
                    <p className="text-[11px] text-zinc-500">Mtaalamu: {rev.therapistId}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteReview(rev.id)}
                    className="p-2 text-zinc-500 hover:text-red-400 cursor-pointer shrink-0"
                    aria-label="Futa feedback"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* ALL BOOKINGS */}
        {section === 'bookings' && (
          <div className="space-y-3">
            <BackButton onClick={() => setSection('reports')} label="Rudi Ripoti" />
            {bookings.length === 0 ? (
              <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-300">
                <CalendarCheck className="w-7 h-7 text-zinc-500 mx-auto mb-2" />
                Hakuna booking yoyote kwenye app bado.
              </div>
            ) : (
              bookings.map((b) => (
                <div
                  key={b.id}
                  className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {b.clientName} → {b.therapistName}
                      </p>
                      <p className="text-xs text-zinc-400 font-mono-num">
                        {b.serviceName} · {b.date} {b.timeSlot} · {b.locationType}
                      </p>
                      {b.address && <p className="text-xs text-zinc-500">{b.address}</p>}
                    </div>
                    <div className="text-right">
                      <p className="font-mono-num text-sm font-bold text-[#D4AF37]">
                        {formatTsh(b.priceTsh)}
                      </p>
                      <p className="text-[11px] text-emerald-400">{b.status}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(['Imethibitishwa', 'Imekamilika', 'Imeghairiwa'] as BookingStatus[]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => void handleBookingStatus(b.id, st)}
                          className={`px-3 min-h-[32px] text-[11px] rounded-lg border cursor-pointer ${
                            b.status === st
                              ? 'bg-[#0a5c3a] border-[#D4AF37] text-white'
                              : 'bg-[#121212] border-zinc-700 text-zinc-300'
                          }`}
                        >
                          {st}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeleteBooking(b.id)}
                      className="px-3 min-h-[32px] text-[11px] text-red-400 hover:bg-red-950/40 rounded-lg inline-flex items-center gap-1 cursor-pointer ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Futa</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ALL USERS */}
        {section === 'users' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <BackButton onClick={() => setSection('reports')} label="Rudi Ripoti" />
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: `Wote (${users.length})` },
                    { id: 'client', label: 'Wateja' },
                    { id: 'therapist', label: 'Watoa Huduma' },
                    { id: 'blocked', label: `Waliozuiwa (${blockedUsersCount})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setUserFilter(f.id)}
                    className={`px-3 min-h-[34px] text-[11px] font-semibold rounded-lg border cursor-pointer transition ${
                      userFilter === f.id
                        ? f.id === 'blocked'
                          ? 'bg-red-600 border-red-500 text-white'
                          : 'bg-[#D4AF37] border-[#D4AF37] text-[#0d0d0d]'
                        : 'bg-[#1a1a1a] border-zinc-700 text-zinc-300 hover:border-zinc-500'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* ADMIN: PROVISION NEW FUNDI EMAIL + PASSWORD ACCOUNT */}
            <form
              onSubmit={handleCreateProviderAccount}
              className="bg-[#1a1a1a] border border-[#D4AF37]/30 rounded-2xl p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#D4AF37]" />
                  <h3 className="text-sm font-semibold text-white">
                    Unda Akaunti ya Fundi (Email + Password)
                  </h3>
                </div>
                <span className="text-[11px] text-zinc-400">
                  Admin hatolewi nje anapomuunda fundi
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={provName}
                  onChange={(e) => setProvName(e.target.value)}
                  placeholder="Jina la fundi (mf. Eva M.)"
                  className="min-h-[40px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white placeholder:text-zinc-500"
                  maxLength={60}
                />
                <input
                  type="email"
                  value={provEmail}
                  onChange={(e) => setProvEmail(e.target.value)}
                  placeholder="eva@massacare.co.tz"
                  className="min-h-[40px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white placeholder:text-zinc-500"
                />
                <div className="relative">
                  <input
                    type={showProvPass ? 'text' : 'password'}
                    value={provPass}
                    onChange={(e) => setProvPass(e.target.value)}
                    placeholder="Password (herufi 6+)"
                    autoComplete="new-password"
                    className="w-full min-h-[40px] pl-3 pr-9 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white placeholder:text-zinc-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowProvPass((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
                    aria-label={showProvPass ? 'Ficha password' : 'Onyesha password'}
                  >
                    {showProvPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <input
                  type="tel"
                  value={provPhone}
                  onChange={(e) => setProvPhone(e.target.value)}
                  placeholder="Simu (hiari, mf. 0712...)"
                  className="min-h-[40px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white placeholder:text-zinc-500"
                />
                <select
                  value={provCity}
                  onChange={(e) => setProvCity(e.target.value)}
                  className="min-h-[40px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  list="therapist-id-suggestions"
                  value={provLinkId}
                  onChange={(e) => setProvLinkId(e.target.value)}
                  placeholder="Unganisha ID (hiari, mf. amira-hassan)"
                  className="min-h-[40px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white placeholder:text-zinc-500"
                />
              </div>
              <datalist id="therapist-id-suggestions">
                {THERAPISTS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
                {providerApps.map((p) => (
                  <option key={p.userId} value={p.userId}>
                    {p.name}
                  </option>
                ))}
              </datalist>

              {provFormMsg && (
                <p
                  className={`text-xs rounded-xl px-3 py-2 border ${
                    provFormMsg.ok
                      ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-200'
                      : 'bg-red-950/50 border-red-700/60 text-red-200'
                  }`}
                >
                  {provFormMsg.text}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-zinc-500">
                  Kwa fundi aliyepo tayari, tumia kitufe cha <span className="text-zinc-300">Reset Password</span> kumtumia kiungo cha kubadili password yake.
                </p>
                <button
                  type="submit"
                  disabled={creatingProv}
                  className="px-4 min-h-[38px] bg-[#0a5c3a] hover:bg-[#0d754a] disabled:opacity-60 border border-[#D4AF37]/60 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{creatingProv ? 'Inaunda...' : 'Unda Akaunti'}</span>
                </button>
              </div>
            </form>

            <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl overflow-hidden">
              {filteredUsers.length === 0 ? (
                <div className="p-8 text-center text-sm text-zinc-400">
                  <Users className="w-7 h-7 text-zinc-600 mx-auto mb-2" />
                  {userFilter === 'blocked'
                    ? 'Hakuna mteja au mtoa huduma aliyezuiwa.'
                    : 'Hakuna watumiaji katika kichujio hiki.'}
                </div>
              ) : (
                <div className="divide-y divide-zinc-800">
                  {filteredUsers.map((u) => {
                    const isOwnerAccount =
                      u.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
                    return (
                      <div
                        key={u.userId}
                        className={`p-4 flex flex-wrap items-center justify-between gap-3 text-xs ${
                          u.blocked ? 'bg-red-950/20' : ''
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-white">{u.name}</p>
                            <span
                              className={`font-semibold uppercase tracking-wider text-[10px] ${
                                u.role === 'therapist' ? 'text-[#D4AF37]' : 'text-emerald-400'
                              }`}
                            >
                              {u.role === 'therapist' ? 'Mtoa Huduma' : 'Mteja'}
                            </span>
                            {u.role === 'therapist' && u.therapistId && (
                              <span className="px-2 py-0.5 text-[10px] font-mono-num bg-zinc-900 border border-[#D4AF37]/40 text-[#D4AF37] rounded">
                                ID: {u.therapistId}
                              </span>
                            )}
                            {u.blocked && (
                              <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-red-600 text-white rounded">
                                AMEZUIWA
                              </span>
                            )}
                          </div>
                          <p className="text-zinc-400">
                            {u.email || '—'} · {u.phone || 'Hana simu'} · {u.city}
                          </p>
                          {u.blocked && u.blockedReason && (
                            <p className="text-[11px] text-red-300">
                              Sababu: {u.blockedReason}
                            </p>
                          )}
                        </div>

                        {!isOwnerAccount && (
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {u.role === 'therapist' && (
                              <>
                                {u.email && (
                                  <button
                                    type="button"
                                    disabled={resettingUid === u.userId}
                                    onClick={() => void handleSendProviderReset(u)}
                                    className="px-3 min-h-[36px] bg-zinc-800 hover:bg-zinc-700 disabled:opacity-60 border border-zinc-700 text-zinc-100 text-[11px] font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <KeyRound className="w-3.5 h-3.5 text-[#D4AF37]" />
                                    <span>
                                      {resettingUid === u.userId ? 'Inatuma...' : 'Reset Password'}
                                    </span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setLinkingTarget(u);
                                    setLinkingId(u.therapistId || u.userId);
                                  }}
                                  className="px-3 min-h-[36px] bg-zinc-800 hover:bg-zinc-700 border border-[#D4AF37]/40 text-[#D4AF37] text-[11px] font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Link2 className="w-3.5 h-3.5" />
                                  <span>Link ID</span>
                                </button>
                              </>
                            )}
                            {u.blocked ? (
                              <button
                                type="button"
                                onClick={() => void handleUnblockUser(u)}
                                className="px-3.5 min-h-[36px] bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Fungua (Unblock)</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setBlockingTarget(u);
                                  setBlockReason('');
                                }}
                                className="px-3.5 min-h-[36px] bg-red-700 hover:bg-red-600 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>Zuia (Block)</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* CHAT LOGS MODERATION + ADMIN REPLIES */}
        {section === 'chats' && (
          <div className="space-y-3">
            <BackButton
              onClick={() => (selectedConv ? setSelectedConv(null) : setSection('approvals'))}
              label={selectedConv ? 'Rudi Orodha' : 'Rudi Maombi'}
            />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[420px]">
              <div className="lg:col-span-5 bg-[#1a1a1a] border border-zinc-800 rounded-2xl divide-y divide-zinc-800 overflow-y-auto max-h-[480px]">
                {conversations.length === 0 ? (
                  <div className="p-8 text-center text-xs text-zinc-400">
                    Hakuna mazungumzo bado.
                  </div>
                ) : (
                  conversations.map((conv) => {
                    const isReview = conv.therapistId === ADMIN_REVIEW_THERAPIST_ID;
                    return (
                      <div
                        key={conv.conversationId}
                        className={`flex items-start gap-2 p-3 ${
                          selectedConv?.conversationId === conv.conversationId
                            ? 'bg-red-950/30'
                            : 'hover:bg-[#222222]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedConv(conv)}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-white truncate">
                              {isReview
                                ? `${conv.clientName} ↔ Admin`
                                : `${conv.clientName} ↔ ${conv.therapistName}`}
                            </p>
                            {isReview && (
                              <span className="text-[10px] font-bold bg-[#D4AF37] text-[#0d0d0d] px-1.5 py-0.5 rounded shrink-0">
                                UHAKIKI
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-zinc-400 truncate mt-1">{conv.lastMessage}</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteConversation(conv.conversationId)}
                          className="p-2 text-zinc-500 hover:text-red-400 cursor-pointer shrink-0"
                          aria-label="Futa mazungumzo"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="lg:col-span-7 bg-[#141414] border border-zinc-800 rounded-2xl flex flex-col overflow-hidden max-h-[480px]">
                {!selectedConv ? (
                  <div className="flex-1 flex items-center justify-center p-8 text-xs text-zinc-500">
                    <MessageSquare className="w-5 h-5 mr-2" />
                    Chagua mazungumzo kukagua au kujibu ujumbe.
                  </div>
                ) : (
                  <>
                    <div className="flex-1 p-4 overflow-y-auto space-y-2.5">
                      {convMessages.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-xl px-3.5 py-2 text-xs ${
                            m.role === 'system'
                              ? 'bg-[#2a1500] border border-[#D4AF37]/35 text-amber-200'
                              : m.role === 'therapist'
                                ? 'bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-zinc-100'
                                : 'bg-[#1e1e1e] border border-zinc-800 text-zinc-200'
                          }`}
                        >
                          <p className="font-semibold text-[10px] text-[#D4AF37] mb-0.5">
                            {m.senderName} ({m.role})
                          </p>
                          <p>{m.text}</p>
                        </div>
                      ))}
                    </div>
                    <form
                      onSubmit={handleSendAdminChatReply}
                      className="p-3 border-t border-zinc-800 bg-[#101010] flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={adminReplyText}
                        onChange={(e) => setAdminReplyText(e.target.value)}
                        maxLength={500}
                        placeholder="Jibu kama Admin..."
                        className="flex-1 min-h-[40px] px-3 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white"
                      />
                      <button
                        type="submit"
                        disabled={!adminReplyText.trim() || sendingAdminReply}
                        className="min-h-[40px] px-3.5 bg-[#D4AF37] disabled:opacity-40 text-[#0d0d0d] font-bold text-xs rounded-xl inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Tuma</span>
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* PROVIDERS */}
        {section === 'providers' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <BackButton onClick={() => setSection('approvals')} label="Rudi Maombi" />
              <button
                type="button"
                onClick={() => setEditingProvider('new')}
                className="px-4 min-h-[40px] bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Ongeza Mtaalamu Mpya</span>
              </button>
            </div>

            {providerApps.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Watoa Huduma Wote Uliowasimamia ({providerApps.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {providerApps.map((p) => (
                    <div
                      key={p.userId}
                      className={`bg-[#1a1a1a] border rounded-2xl p-4 space-y-3 ${
                        p.status === 'approved'
                          ? 'border-emerald-600/45'
                          : 'border-zinc-800'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {p.coverPhoto ? (
                          <img
                            src={p.coverPhoto}
                            alt={p.name}
                            className="w-12 h-12 rounded-full object-cover object-top border border-[#D4AF37]/40 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-full bg-zinc-800 border border-[#D4AF37]/40 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <p className="text-sm font-semibold text-white truncate">{p.name}</p>
                            {p.status === 'approved' && (
                              <BadgeCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-zinc-400 truncate">
                            {p.area}, {p.city}
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-zinc-400">
                        Kuanzia: {formatTsh(p.priceFromTsh)} · Hali:{' '}
                        <strong className="text-zinc-200">{p.status}</strong>
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingProvider(p)}
                          className="flex-1 min-h-[36px] bg-[#242424] hover:bg-[#303030] border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Hariri</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSection('approvals');
                            setSelectedApp(p);
                          }}
                          className="px-3 min-h-[36px] bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs rounded-lg cursor-pointer"
                        >
                          Chat
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingProvider(p)}
                          className="px-3 min-h-[36px] bg-red-950/50 hover:bg-red-900/60 border border-red-600/40 text-red-300 text-xs rounded-lg cursor-pointer"
                          aria-label="Futa mtaalamu"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <h3 className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
              Wataalamu Maalum (Featured) — Ficha / Rudisha
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {THERAPISTS.map((t) => {
                const isHidden = hiddenFeaturedSet.has(t.id);
                return (
                  <div
                    key={t.id}
                    className={`bg-[#1a1a1a] border rounded-2xl p-4 space-y-2.5 ${
                      isHidden ? 'border-zinc-800 opacity-60' : 'border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={t.photo}
                        alt={t.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-full object-cover object-top border border-[#D4AF37]/40"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <p className="text-sm font-semibold text-white truncate">{t.name}</p>
                          <BadgeCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
                        </div>
                        <p className="text-xs text-zinc-400">{t.city}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <p className="text-xs text-zinc-400">
                        Huduma: {t.services.length} · {t.rating.toFixed(1)}/5
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleToggleFeaturedHidden(t.id, t.name)}
                        className={`px-2.5 min-h-[30px] rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                          isHidden
                            ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                            : 'bg-zinc-800 hover:bg-red-950/70 text-zinc-300 hover:text-red-300'
                        }`}
                      >
                        {isHidden ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{isHidden ? 'Rudisha' : 'Ficha'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* LIVE CMS CONTENT EDITOR */}
        {section === 'cms' && (
          <div className="space-y-4">
            <BackButton onClick={() => setSection('approvals')} label="Rudi Maombi" />
            <AdminCmsPanel
              mode="cms"
              appConfig={appConfig}
              onSaved={(next) => onAppConfigSaved?.(next)}
              onNotify={onNotify}
            />
          </div>
        )}

        {/* SHARE, QR, INSTALL & PLAY STORE GUIDE */}
        {section === 'publish' && (
          <div className="space-y-4">
            <BackButton onClick={() => setSection('approvals')} label="Rudi Maombi" />
            <AdminCmsPanel
              mode="publish"
              appConfig={appConfig}
              onSaved={(next) => onAppConfigSaved?.(next)}
              onNotify={onNotify}
            />
          </div>
        )}

        {/* SAFETY & ADMIN PASSWORD LOCK */}
        {section === 'safety' && (
          <div className="space-y-4">
            <BackButton onClick={() => setSection('reports')} label="Rudi Ripoti" />
            <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-3">
                <PhoneCall className="w-6 h-6 text-red-400" />
                <div>
                  <h2 className="text-base font-semibold text-white">Namba ya Dharura ya Admin</h2>
                  <p className="font-mono-num text-lg font-bold text-[#ffcc00]">
                    {appConfig.adminPhoneDisplay || DEFAULT_APP_CONFIG.adminPhoneDisplay}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSection('cms')}
                    className="text-[11px] text-[#D4AF37] hover:underline cursor-pointer"
                  >
                    Badili namba hii kwenye Hariri App →
                  </button>
                </div>
              </div>
              <div className="bg-[#121212] border border-emerald-700/35 rounded-xl p-4 text-xs text-zinc-300 leading-relaxed flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <p>
                  Sehemu ya Admin inalindwa kwa tabaka 2: <strong>Password ya Admin</strong> inayodaiwa kila mara unapofungua ukurasa huu, na akaunti ya mmiliki (<strong>{ADMIN_EMAIL}</strong>) iliyopewa ruhusa kwenye <code>firestore.rules</code>.
                </p>
              </div>
            </div>

            <div className="bg-[#1a1a1a] border border-red-600/35 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Lock className="w-4 h-4 text-red-400" />
                <span>Usalama wa Password ya Admin</span>
              </div>

              <p className="text-xs text-zinc-400 leading-relaxed">
                Password hii inakaguliwa ndani ya App moja kwa moja kwenye kifaa hiki bila tatizo la mtandao. Tunashauri utumie password ndefu yenye angalau herufi 8.
              </p>
              <form onSubmit={handleChangeAdminPassword} className="space-y-3 max-w-md">
                <input
                  type="password"
                  value={currentPass}
                  onChange={(e) => setCurrentPass(e.target.value)}
                  placeholder="Password ya sasa"
                  autoComplete="current-password"
                  className="w-full min-h-[44px] px-3.5 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500"
                />
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="Password mpya (angalau herufi 6)"
                  autoComplete="new-password"
                  className="w-full min-h-[44px] px-3.5 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500"
                />
                <input
                  type="password"
                  value={confirmNewPass}
                  onChange={(e) => setConfirmNewPass(e.target.value)}
                  placeholder="Thibitisha password mpya"
                  autoComplete="new-password"
                  className="w-full min-h-[44px] px-3.5 bg-[#121212] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500"
                />
                <button
                  type="submit"
                  disabled={changingPass}
                  className="px-5 min-h-[44px] bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-60 text-[#0d0d0d] font-bold text-xs rounded-xl inline-flex items-center gap-2 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{changingPass ? 'Inabadili...' : 'Badili Password ya Admin'}</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </main>

      {/* BLOCK USER CONFIRMATION MODAL */}
      {blockingTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Zuia ${blockingTarget.name}`}
        >
          <form
            onSubmit={handleConfirmBlock}
            className="w-full max-w-md bg-[#161616] border border-red-600/70 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <BackButton onClick={() => setBlockingTarget(null)} label="Rudi" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-red-400">
                {blockingTarget.role === 'therapist' ? 'Mtoa Huduma' : 'Mteja'}
              </span>
            </div>

            <div className="space-y-1">
              <h3 className="font-serif-brand text-2xl font-semibold text-white flex items-center gap-2">
                <Ban className="w-5 h-5 text-red-400" />
                <span>Zuia {blockingTarget.name}?</span>
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Mtumiaji huyu hataweza kutuma ujumbe, kuweka booking, wala kutumia MassaCare Tz hadi utakapomfungulia.
              </p>
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-zinc-300">
                Sababu ya kumzuia (itaonekana kwake)
              </label>
              <textarea
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                rows={3}
                maxLength={190}
                placeholder="Mfano: Ukiukwaji wa sheria za usalama za MassaCare Tz."
                className="w-full p-3 bg-[#101010] border border-zinc-700 focus:border-red-500 focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500 resize-none"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setBlockingTarget(null)}
                className="flex-1 min-h-[44px] bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Ghairi
              </button>
              <button
                type="submit"
                disabled={savingBlock}
                className="flex-1 min-h-[44px] bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>{savingBlock ? 'Inazuia...' : 'Thibitisha Kumzuia'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
      {/* PHOTO ZOOM LIGHTBOX */}
      {zoomPhotoUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          onClick={() => setZoomPhotoUrl(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setZoomPhotoUrl(null)}
            className="absolute top-4 right-4 w-10 h-10 bg-zinc-900 border border-zinc-700 rounded-full flex items-center justify-center text-white cursor-pointer"
            aria-label="Funga picha"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={zoomPhotoUrl}
            alt="Picha ya mtoa huduma"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-2xl object-contain border border-[#D4AF37]/40"
          />
        </div>
      )}
      {/* ADMIN PROVIDER CREATE / EDIT MODAL */}
      {editingProvider && (
        <AdminProviderEditorModal
          initialProfile={editingProvider === 'new' ? null : editingProvider}
          citiesList={citiesList.length > 0 ? citiesList : ['Dar es Salaam', 'Arusha', 'Mwanza', 'Dodoma', 'Zanzibar']}
          onClose={() => setEditingProvider(null)}
          onSaved={(saved, isNew) => {
            setProviderApps((prev) =>
              isNew
                ? [saved, ...prev]
                : prev.map((p) => (p.userId === saved.userId ? saved : p))
            );
            if (selectedApp?.userId === saved.userId) {
              setSelectedApp(saved);
            }
            setEditingProvider(null);
          }}
          onNotify={onNotify}
        />
      )}

      {/* ADMIN DELETE PROVIDER CONFIRMATION */}
      {deletingProvider && (
        <div
          className="fixed inset-0 z-[110] bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-[#161616] border border-red-600/70 rounded-2xl p-5 space-y-4 shadow-2xl">
            <h3 className="font-serif-brand text-2xl font-semibold text-white">
              Futa {deletingProvider.name}?
            </h3>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Kitendo hiki kitamfuta mtaalamu huyu pamoja na picha zake zote kutoka MassaCare Tz.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeletingProvider(null)}
                className="flex-1 min-h-[42px] bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Ghairi
              </button>
              <button
                type="button"
                disabled={deletingProviderBusy}
                onClick={() => void handleConfirmDeleteProvider()}
                className="flex-1 min-h-[42px] bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deletingProviderBusy ? 'Inafuta...' : 'Ndiyo, Futa'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ADMIN LINK THERAPIST ID MODAL */}
      {linkingTarget && (
        <div
          className="fixed inset-0 z-[110] bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveProviderLink}
            className="w-full max-w-sm bg-[#161616] border border-[#D4AF37]/50 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="space-y-1">
              <h3 className="font-serif-brand text-2xl font-semibold text-white">
                Unganisha ID ya {linkingTarget.name}
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Fundi ataona booking, wateja, chat, na mapato ya ID hii pekee. Hawezi kuibadilisha mwenyewe.
              </p>
            </div>
            <div className="space-y-1">
              <label className="block text-xs text-zinc-300">Therapist ID</label>
              <input
                type="text"
                list="therapist-id-suggestions"
                value={linkingId}
                onChange={(e) => setLinkingId(e.target.value)}
                placeholder="Mfano: amira-hassan"
                className="w-full min-h-[42px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs font-mono-num text-white"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setLinkingTarget(null);
                  setLinkingId('');
                }}
                className="flex-1 min-h-[42px] bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Ghairi
              </button>
              <button
                type="submit"
                disabled={savingLink}
                className="flex-1 min-h-[42px] bg-[#0a5c3a] hover:bg-[#0d754a] disabled:opacity-60 border border-[#D4AF37]/60 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>{savingLink ? 'Inahifadhi...' : 'Hifadhi ID'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
