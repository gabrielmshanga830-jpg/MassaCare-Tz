import React, { useEffect, useMemo, useRef, useState } from 'react';
import { formatTsh } from '../data/therapists';
import {
  changeMyProviderPassword,
  markConversationReadByProvider,
  sendConversationMessage,
  subscribeConversationMessages,
  subscribeMyProviderProfile,
  subscribeProviderBookings,
  subscribeProviderConversations,
  subscribeProviderReviews,
  updateBookingStatus,
} from '../firebase';
import {
  Booking,
  BookingStatus,
  ChatMessage,
  Conversation,
  ProviderProfile,
  Review,
  UserProfile,
} from '../types/massacare';
import {
  ArrowLeftRight,
  BadgeCheck,
  CalendarCheck,
  Camera,
  CheckCircle2,
  Clock,
  KeyRound,
  LogOut,
  MessageSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { BackButton } from './BackButton';
import { ProviderProfileSetup } from './ProviderProfileSetup';
import { AdminReviewChat } from './AdminReviewChat';

interface ProviderDashboardProps {
  profile: UserProfile;
  isAdmin: boolean;
  onSwitchRole: () => void;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}

type ProviderTab = 'profile' | 'adminChat' | 'inbox' | 'clients' | 'bookings' | 'feedback';

export const ProviderDashboard: React.FC<ProviderDashboardProps> = ({
  profile,
  isAdmin,
  onSwitchRole,
  onLogout,
  onNotify,
}) => {
  // Single immutable provider identity locked to this account (set by Admin or own UID)
  const myProviderId = (profile.therapistId || profile.userId)
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);

  const [tab, setTab] = useState<ProviderTab>('profile');
  const [didInitTab, setDidInitTab] = useState(false);
  const [myProviderProfile, setMyProviderProfile] = useState<ProviderProfile | null>(null);
  const [loadedProviderProfile, setLoadedProviderProfile] = useState(false);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const [threadMessages, setThreadMessages] = useState<ChatMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [accessNotice, setAccessNotice] = useState<string | null>(null);

  // Self-service password change state (affects ONLY this provider's Firebase Auth account)
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [changingPass, setChangingPass] = useState(false);
  const [passMsg, setPassMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);
  const canAccessProviderData = profile.role === 'therapist';
  const displayName = myProviderProfile?.name || profile.name || profile.email.split('@')[0] || 'Fundi';

  // Hard URL parameter tampering guard: reject any attempt to inspect another providerId
  useEffect(() => {
    if (isAdmin) return;
    const params = new URLSearchParams(window.location.search);
    const requested =
      params.get('providerId') || params.get('therapistId') || params.get('id');
    if (requested && requested.trim() !== myProviderId) {
      onNotify('Huna ruhusa ya kufungua akaunti ya fundi mwingine.');
      void onLogout();
    }
  }, [isAdmin, myProviderId, onLogout, onNotify]);

  // Live subscription to this provider's own onboarding & approval profile
  useEffect(() => {
    if (!canAccessProviderData) return;
    const unsub = subscribeMyProviderProfile(profile.userId, (loaded) => {
      setMyProviderProfile(loaded);
      setLoadedProviderProfile(true);
      if (!didInitTab) {
        setDidInitTab(true);
        if (loaded?.status === 'approved') {
          setTab('inbox');
        } else {
          setTab('profile');
        }
      }
    });
    return () => unsub();
  }, [canAccessProviderData, profile.userId, didInitTab]);

  // Live subscription ONLY to THIS provider's conversations: where('therapistId', '==', myProviderId)
  useEffect(() => {
    if (!canAccessProviderData || !myProviderId) return;
    setAccessNotice(null);
    const unsub = subscribeProviderConversations(
      myProviderId,
      (list) => setConversations(list.filter((c) => c.therapistId === myProviderId)),
      () =>
        setAccessNotice(
          'Imeshindikana kusoma mazungumzo yako. Hakikisha umeingia na akaunti yako sahihi ya Fundi.'
        )
    );
    return () => unsub();
  }, [canAccessProviderData, myProviderId]);

  // Live subscription ONLY to THIS provider's bookings: where('therapistId', '==', myProviderId)
  useEffect(() => {
    if (!canAccessProviderData || !myProviderId) return;
    setLoadingBookings(true);
    const unsub = subscribeProviderBookings(
      myProviderId,
      (list) => {
        setBookings(list.filter((b) => b.therapistId === myProviderId));
        setLoadingBookings(false);
      },
      () => {
        setLoadingBookings(false);
        setAccessNotice(
          'Imeshindikana kusoma booking zako. Hakikisha umeingia na akaunti yako sahihi ya Fundi.'
        );
      }
    );
    return () => unsub();
  }, [canAccessProviderData, myProviderId]);

  // Live subscription ONLY to THIS provider's reviews/feedback: where('therapistId', '==', myProviderId)
  useEffect(() => {
    if (!canAccessProviderData || !myProviderId) return;
    const unsub = subscribeProviderReviews(
      myProviderId,
      (list) => setReviews(list.filter((r) => r.therapistId === myProviderId)),
      () => setReviews([])
    );
    return () => unsub();
  }, [canAccessProviderData, myProviderId]);

  // Subscribe to selected conversation messages (strict ownership check)
  useEffect(() => {
    if (!selectedConv) {
      setThreadMessages([]);
      return;
    }
    if (selectedConv.therapistId !== myProviderId) {
      setSelectedConv(null);
      setThreadMessages([]);
      onNotify('Huna ruhusa ya kusoma ujumbe wa fundi mwingine.');
      void onLogout();
      return;
    }
    if (selectedConv.unreadByProvider) {
      void markConversationReadByProvider(selectedConv.conversationId);
    }
    const unsub = subscribeConversationMessages(
      selectedConv.conversationId,
      (msgs) => setThreadMessages(msgs)
    );
    return () => unsub();
  }, [selectedConv, myProviderId, onLogout, onNotify]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadMessages.length]);

  const unreadCount = useMemo(
    () => conversations.filter((c) => c.unreadByProvider).length,
    [conversations]
  );

  // Derived strictly from THIS provider's own bookings and conversations
  const myClients = useMemo(() => {
    const map = new Map<
      string,
      {
        clientId: string;
        name: string;
        bookingCount: number;
        totalSpentTsh: number;
        hasChat: boolean;
        lastActivityMs: number;
      }
    >();
    for (const b of bookings) {
      const existing = map.get(b.userId) || {
        clientId: b.userId,
        name: b.clientName,
        bookingCount: 0,
        totalSpentTsh: 0,
        hasChat: false,
        lastActivityMs: 0,
      };
      existing.bookingCount += 1;
      if (b.status === 'Imekamilika') {
        existing.totalSpentTsh += b.priceTsh;
      }
      existing.lastActivityMs = Math.max(existing.lastActivityMs, b.updatedAtMs || b.createdAtMs);
      map.set(b.userId, existing);
    }
    for (const c of conversations) {
      const existing = map.get(c.clientId) || {
        clientId: c.clientId,
        name: c.clientName,
        bookingCount: 0,
        totalSpentTsh: 0,
        hasChat: false,
        lastActivityMs: 0,
      };
      existing.hasChat = true;
      existing.lastActivityMs = Math.max(existing.lastActivityMs, c.updatedAtMs || 0);
      map.set(c.clientId, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.lastActivityMs - a.lastActivityMs);
  }, [bookings, conversations]);

  const completedRevenueTsh = useMemo(
    () =>
      bookings
        .filter((b) => b.status === 'Imekamilika')
        .reduce((sum, b) => sum + b.priceTsh, 0),
    [bookings]
  );

  const pendingRevenueTsh = useMemo(
    () =>
      bookings
        .filter((b) => b.status === 'Imethibitishwa')
        .reduce((sum, b) => sum + b.priceTsh, 0),
    [bookings]
  );

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = replyText.trim();
    if (!clean || !selectedConv || sendingReply) return;
    if (selectedConv.therapistId !== myProviderId) {
      onNotify('Huna ruhusa ya kutuma ujumbe kwa akaunti hii.');
      void onLogout();
      return;
    }
    setSendingReply(true);
    setReplyText('');
    try {
      await sendConversationMessage({
        conversationId: selectedConv.conversationId,
        senderId: profile.userId,
        senderName: displayName,
        role: 'therapist',
        text: clean,
      });
    } catch {
      onNotify('Imeshindikana kutuma jibu. Jaribu tena.');
      setReplyText(clean);
    } finally {
      setSendingReply(false);
    }
  };

  const handleUpdateBooking = async (booking: Booking, status: BookingStatus) => {
    if (booking.therapistId !== myProviderId) {
      onNotify('Huna ruhusa ya kubadili booking ya fundi mwingine.');
      void onLogout();
      return;
    }
    try {
      await updateBookingStatus(booking.id, status);
      onNotify(`Booking imewekwa: ${status}`);
    } catch {
      onNotify('Imeshindikana kubadili hali ya booking.');
    }
  };

  const handleChangeMyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    if (!currPass.trim()) {
      setPassMsg({ ok: false, text: 'Weka password yako ya sasa.' });
      return;
    }
    if (newPass.trim().length < 6) {
      setPassMsg({ ok: false, text: 'Password mpya lazima iwe na angalau herufi 6.' });
      return;
    }
    if (newPass !== confirmPass) {
      setPassMsg({ ok: false, text: 'Password mpya hazifanani.' });
      return;
    }
    setChangingPass(true);
    try {
      await changeMyProviderPassword(currPass, newPass);
      setCurrPass('');
      setNewPass('');
      setConfirmPass('');
      setPassMsg({ ok: true, text: 'Password yako imebadilishwa kikamilifu!' });
      onNotify('Password yako imebadilishwa.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('auth/wrong-password') || msg.includes('auth/invalid-credential')) {
        setPassMsg({ ok: false, text: 'Password ya sasa si sahihi.' });
      } else {
        setPassMsg({
          ok: false,
          text: msg || 'Imeshindikana kubadili password. Hakikisha uliweka password sahihi.',
        });
      }
    } finally {
      setChangingPass(false);
    }
  };

  const formatTime = (ts: number) =>
    new Date(ts).toLocaleString('sw-TZ', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });

  if (!canAccessProviderData) {
    return (
      <div className="min-h-screen bg-[#0d0d0d] text-zinc-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#1a1a1a] border border-[#D4AF37]/40 rounded-2xl p-6 text-center space-y-4">
          <div className="flex justify-start">
            <BackButton onClick={onSwitchRole} label="Rudi Nyuma" />
          </div>
          <ShieldAlert className="w-10 h-10 text-[#D4AF37] mx-auto" />
          <h1 className="font-serif-brand text-3xl font-semibold text-white">
            Akaunti Hii si ya Fundi
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Akaunti hii haijasajiliwa kama Mtoa Huduma / Fundi. Tafadhali rudi nyuma na ingia na Email na Password yako ya Fundi.
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onLogout}
              className="w-full min-h-[46px] bg-[#D4AF37] text-[#0d0d0d] font-semibold text-sm rounded-xl cursor-pointer"
            >
              Ondoka &amp; Ingia kama Fundi
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0d0d0d] text-zinc-100 pb-12">
      <header className="sticky top-0 z-40 bg-[#0d0d0d]/95 backdrop-blur-md border-b border-[#D4AF37]/30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BackButton
              onClick={() => {
                if (selectedConv) {
                  setSelectedConv(null);
                } else if (tab !== 'inbox') {
                  setTab('inbox');
                } else {
                  onSwitchRole();
                }
              }}
              label="Rudi"
            />
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
                Akaunti Binafsi ya Fundi
              </p>
              <h1 className="font-serif-brand text-2xl font-semibold text-white leading-none">
                Massa<span className="text-[#D4AF37]">Care</span> Tz
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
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
              className="px-3 min-h-[38px] border border-zinc-800 hover:border-red-500/40 text-xs text-zinc-400 hover:text-red-300 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              aria-label="Ondoka"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {/* Personal Welcome Banner (replaces dropdown — Fundi only ever sees their own account) */}
        <div className="bg-[#161616] border border-[#D4AF37]/35 rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-white">
              Karibu, <span className="text-[#D4AF37]">{displayName}</span> — Hii ni Akaunti Yako
            </p>
            <p className="text-[11px] text-zinc-400">
              {profile.email || 'Akaunti ya Fundi'} · Unaona booking, wateja, chat na mapato yako pekee.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300 font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span>Imefungwa Binafsi</span>
          </div>
        </div>

        {/* Live Approval Status Strip */}
        {loadedProviderProfile && myProviderProfile?.status !== 'approved' && (
          <div
            className={`rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3 ${
              myProviderProfile?.status === 'pending'
                ? 'bg-amber-950/30 border-[#D4AF37]/50'
                : myProviderProfile?.status === 'rejected'
                  ? 'bg-red-950/35 border-red-500/50'
                  : 'bg-[#171717] border-[#D4AF37]/40'
            }`}
          >
            <div className="flex items-start gap-3">
              {myProviderProfile?.status === 'pending' ? (
                <Clock className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
              ) : myProviderProfile?.status === 'rejected' ? (
                <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              ) : (
                <Camera className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-white">
                  {myProviderProfile?.status === 'pending'
                    ? 'Wasifu wako upo kwa Admin kwa uhakiki'
                    : myProviderProfile?.status === 'rejected'
                      ? 'Admin amerudisha wasifu wako kwa marekebisho'
                      : 'Kamilisha Wasifu na Picha zako ili Uthibitishwe'}
                </p>
                <p className="text-xs text-zinc-300">
                  {myProviderProfile?.status === 'pending'
                    ? 'Wateja hawataona akaunti yako bado. Zungumza na Admin kwenye "Chat na Admin" ili akuhakiki na kukuthibitisha.'
                    : myProviderProfile?.status === 'rejected'
                      ? myProviderProfile.adminNote || 'Tafadhali rekebisha taarifa au picha kisha utume tena.'
                      : 'Weka maelezo ya huduma na pakia picha zako, kisha tuma kwa Admin akuhakiki.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {tab !== 'profile' && (
                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className="px-3.5 min-h-[38px] bg-[#D4AF37] text-[#0d0d0d] font-bold text-xs rounded-xl cursor-pointer"
                >
                  Wasifu &amp; Picha
                </button>
              )}
              {tab !== 'adminChat' && (
                <button
                  type="button"
                  onClick={() => setTab('adminChat')}
                  className="px-3.5 min-h-[38px] bg-[#0a5c3a] text-white font-semibold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Chat na Admin</span>
                </button>
              )}
            </div>
          </div>
        )}

        {myProviderProfile?.status === 'approved' && (
          <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-emerald-200">
              <BadgeCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                <strong>Umethibitishwa na Admin!</strong> Wasifu wako ({myProviderProfile.name}) unaonekana live kwa wateja.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab('adminChat')}
              className="text-xs font-semibold text-[#D4AF37] hover:underline cursor-pointer"
            >
              Chat na Admin →
            </button>
          </div>
        )}

        {/* Summary KPIs (STRICTLY THIS PROVIDER'S DATA ONLY) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#1a1a1a] border border-[#D4AF37]/30 rounded-xl p-4 text-center">
            <p className="font-mono-num text-2xl font-bold text-[#D4AF37]">
              {myClients.length}
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">Wateja Wangu</p>
          </div>
          <div className="bg-[#1a1a1a] border border-emerald-700/40 rounded-xl p-4 text-center">
            <p className="font-mono-num text-2xl font-bold text-emerald-400">
              {unreadCount}
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">Ujumbe Mpya</p>
          </div>
          <div className="bg-[#1a1a1a] border border-zinc-800 rounded-xl p-4 text-center">
            <p className="font-mono-num text-2xl font-bold text-white">
              {bookings.length}
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">Booking Zangu</p>
          </div>
          <div className="bg-[#1a1a1a] border border-zinc-800 rounded-xl p-4 text-center">
            <p className="font-mono-num text-lg sm:text-xl font-bold text-[#ffcc00]">
              {formatTsh(completedRevenueTsh)}
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Mapato Yangu{pendingRevenueTsh > 0 ? ` (+${formatTsh(pendingRevenueTsh)})` : ''}
            </p>
          </div>
        </div>

        {accessNotice && (
          <div className="bg-red-950/50 border border-red-600/40 text-red-200 text-xs rounded-xl p-3.5">
            {accessNotice}
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar border-b border-zinc-800">
          {(
            [
              {
                id: 'profile',
                label: 'Wasifu & Password',
                icon: <Camera className="w-4 h-4" />,
              },
              {
                id: 'adminChat',
                label: 'Chat na Admin',
                icon: <ShieldCheck className="w-4 h-4" />,
              },
              {
                id: 'inbox',
                label: `Chat Zangu${unreadCount > 0 ? ` (${unreadCount})` : ''}`,
                icon: <MessageSquare className="w-4 h-4" />,
              },
              {
                id: 'clients',
                label: `Wateja Wangu (${myClients.length})`,
                icon: <Users className="w-4 h-4" />,
              },
              {
                id: 'bookings',
                label: `Booking (${bookings.length})`,
                icon: <CalendarCheck className="w-4 h-4" />,
              },
              {
                id: 'feedback',
                label: `Feedback (${reviews.length})`,
                icon: <Star className="w-4 h-4" />,
              },
            ] as { id: ProviderTab; label: string; icon: React.ReactNode }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`whitespace-nowrap px-3.5 min-h-[44px] text-xs font-medium border-b-2 inline-flex items-center gap-1.5 transition cursor-pointer ${
                tab === item.id
                  ? 'border-[#D4AF37] text-[#D4AF37]'
                  : 'border-transparent text-zinc-400 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {/* ===== INBOX TAB (STRICTLY MY CLIENT CHATS ONLY) ===== */}
        {tab === 'inbox' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[500px]">
            <div
              className={`lg:col-span-4 bg-[#161616] border border-zinc-800 rounded-2xl overflow-hidden flex flex-col ${
                selectedConv ? 'hidden lg:flex' : 'flex'
              }`}
            >
              <div className="px-4 py-3 border-b border-zinc-800 text-xs font-semibold text-zinc-300">
                Wateja Wangu ({conversations.length})
              </div>
              {conversations.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-400 space-y-2 flex-1 flex flex-col items-center justify-center">
                  <MessageSquare className="w-7 h-7 text-zinc-600" />
                  <p>Bado hakuna mteja aliyekutumia ujumbe. Ujumbe wako mpya utaonekana hapa moja kwa moja.</p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-800 overflow-y-auto max-h-[520px]">
                  {conversations.map((conv) => {
                    const active = selectedConv?.conversationId === conv.conversationId;
                    return (
                      <button
                        key={conv.conversationId}
                        type="button"
                        onClick={() => setSelectedConv(conv)}
                        className={`w-full p-4 text-left transition cursor-pointer ${
                          active ? 'bg-[#0a5c3a]/30' : 'hover:bg-[#1f1f1f]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">
                              {conv.clientName}
                            </p>
                          </div>
                          {conv.unreadByProvider && (
                            <span className="text-[10px] font-bold text-[#0d0d0d] bg-[#D4AF37] px-2 py-0.5 rounded-full shrink-0">
                              MPYA
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-400 truncate mt-1.5">
                          {conv.lastMessage}
                        </p>
                        <p className="text-[10px] text-zinc-500 mt-1 font-mono-num">
                          {formatTime(conv.updatedAtMs)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div
              className={`lg:col-span-8 bg-[#121212] border border-zinc-800 rounded-2xl overflow-hidden flex flex-col min-h-[480px] ${
                selectedConv ? 'flex' : 'hidden lg:flex'
              }`}
            >
              {!selectedConv ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-zinc-500 space-y-2">
                  <MessageSquare className="w-8 h-8 text-zinc-700" />
                  <p className="text-sm">Chagua mteja upande wa kushoto kusoma na kujibu ujumbe.</p>
                </div>
              ) : (
                <>
                  <div className="px-4 py-3 border-b border-zinc-800 bg-[#0b0b0b] flex items-center gap-3">
                    <BackButton
                      onClick={() => setSelectedConv(null)}
                      label="Rudi"
                      className="lg:hidden min-h-[36px] px-2.5"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {selectedConv.clientName}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        Mazungumzo binafsi na mteja wako
                      </p>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#0e0e0e] max-h-[380px]">
                    {threadMessages.map((msg) => {
                      if (msg.role === 'system') {
                        return (
                          <div
                            key={msg.id}
                            className="mx-auto max-w-[92%] flex items-start gap-2 bg-[#1a1812] border border-[#D4AF37]/30 rounded-xl px-3.5 py-2 text-xs text-amber-200"
                          >
                            <ShieldAlert className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                            <p>{msg.text}</p>
                          </div>
                        );
                      }
                      const isProviderMsg = msg.role === 'therapist';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isProviderMsg ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm ${
                              isProviderMsg
                                ? 'bg-[#D4AF37] text-[#0d0d0d] font-medium rounded-br-sm'
                                : 'bg-[#1f1f1f] text-zinc-100 rounded-bl-sm border border-zinc-800'
                            }`}
                          >
                            <p className="break-words">{msg.text}</p>
                          </div>
                          <span className="text-[10px] text-zinc-500 mt-1 px-1 font-mono-num">
                            {isProviderMsg ? 'Wewe' : msg.senderName} · {formatTime(msg.ts)}
                          </span>
                        </div>
                      );
                    })}
                    <div ref={endRef} />
                  </div>

                  <form
                    onSubmit={handleSendReply}
                    className="p-3 border-t border-zinc-800 bg-[#141414] flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      maxLength={500}
                      placeholder="Jibu ujumbe wa mteja wako..."
                      className="flex-1 min-h-[44px] px-3.5 bg-[#1c1c1c] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500"
                    />
                    <button
                      type="submit"
                      disabled={!replyText.trim() || sendingReply}
                      className="min-h-[44px] px-4 bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-40 text-[#0d0d0d] font-semibold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Jibu</span>
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        )}

        {/* ===== MY CLIENTS TAB (ONLY CLIENTS WHO BOOKED OR CHATTED WITH ME) ===== */}
        {tab === 'clients' && (
          <div className="space-y-3">
            <BackButton onClick={() => setTab('inbox')} label="Rudi Chat Zangu" />
            {myClients.length === 0 ? (
              <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-400">
                Bado huna wateja waliokuwekea booking au kukutumia ujumbe.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {myClients.map((client) => (
                  <div
                    key={client.clientId}
                    className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{client.name}</p>
                      <p className="text-xs text-zinc-400">
                        Booking: {client.bookingCount}
                        {client.hasChat ? ' · Mna mazungumzo' : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono-num text-sm font-bold text-[#D4AF37]">
                        {formatTsh(client.totalSpentTsh)}
                      </p>
                      <p className="text-[10px] text-zinc-500">Yaliyokamilika</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ===== BOOKINGS & EARNINGS TAB (STRICTLY MY BOOKINGS ONLY) ===== */}
        {tab === 'bookings' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <BackButton onClick={() => setTab('inbox')} label="Rudi Chat Zangu" />
              <div className="inline-flex items-center gap-2 text-xs text-zinc-300 bg-[#161616] border border-zinc-800 rounded-xl px-3.5 py-2">
                <Wallet className="w-4 h-4 text-[#D4AF37]" />
                <span>
                  Yaliyokamilika:{' '}
                  <strong className="font-mono-num text-[#D4AF37]">
                    {formatTsh(completedRevenueTsh)}
                  </strong>
                </span>
              </div>
            </div>
            {loadingBookings ? (
              <p className="text-sm text-zinc-500 py-8 text-center">Inapakia booking zako...</p>
            ) : bookings.length === 0 ? (
              <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-400">
                Hakuna booking yoyote iliyotumwa kwako bado.
              </div>
            ) : (
              bookings.map((b) => (
                <div
                  key={b.id}
                  className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {b.clientName} → {b.serviceName}
                      </p>
                      <p className="text-xs text-zinc-400 font-mono-num">
                        {b.date} · {b.timeSlot} · {b.locationType}
                      </p>
                      {b.address && (
                        <p className="text-xs text-zinc-500 mt-0.5">{b.address}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono-num text-sm font-bold text-[#D4AF37]">
                        {formatTsh(b.priceTsh)}
                      </p>
                      <p className="text-[11px] text-emerald-400">{b.status}</p>
                    </div>
                  </div>

                  {b.status === 'Imethibitishwa' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleUpdateBooking(b, 'Imekamilika')}
                        className="px-3 min-h-[36px] bg-[#0a5c3a] hover:bg-[#0d7349] text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Kamilisha</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleUpdateBooking(b, 'Imeghairiwa')}
                        className="px-3 min-h-[36px] bg-[#1f1f1f] hover:bg-red-950/50 border border-zinc-700 text-zinc-300 hover:text-red-300 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Ghairi</span>
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* ===== FEEDBACK TAB (STRICTLY MY REVIEWS ONLY) ===== */}
        {tab === 'feedback' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <BackButton onClick={() => setTab('inbox')} label="Rudi Chat Zangu" />
            </div>
            {reviews.length === 0 ? (
              <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-400">
                Bado huna maoni mapya kutoka kwa wateja wako.
              </div>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">{rev.authorName}</span>
                    <span className="inline-flex items-center gap-1 text-xs text-[#ffcc00] font-mono-num">
                      <Star className="w-3.5 h-3.5 fill-[#ffcc00]" />
                      {rev.rating}.0
                    </span>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{rev.comment}</p>
                </div>
              ))
            )}
          </div>
        )}

        {/* ===== PROFILE, PHOTOS & SELF-SERVICE PASSWORD TAB ===== */}
        {tab === 'profile' && (
          <div className="space-y-6">
            <ProviderProfileSetup
              account={profile}
              existingProfile={myProviderProfile}
              onSaved={(saved) => {
                setMyProviderProfile(saved);
                if (saved.status === 'pending') {
                  setTab('adminChat');
                }
              }}
              onOpenAdminChat={() => setTab('adminChat')}
              onBack={() => setTab('inbox')}
              onNotify={onNotify}
            />

            {profile.email && (
              <section className="max-w-3xl bg-[#161616] border border-[#D4AF37]/30 rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <KeyRound className="w-4 h-4 text-[#D4AF37]" />
                  <span>Badili Password Yangu</span>
                </div>
                <p className="text-xs text-zinc-400">
                  Mabadiliko haya yanahusu akaunti yako pekee (<strong className="text-zinc-200">{profile.email}</strong>).
                </p>
                <form onSubmit={handleChangeMyPassword} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="password"
                    value={currPass}
                    onChange={(e) => setCurrPass(e.target.value)}
                    placeholder="Password ya sasa"
                    autoComplete="current-password"
                    className="min-h-[42px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white"
                  />
                  <input
                    type="password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="Password mpya (6+)"
                    autoComplete="new-password"
                    className="min-h-[42px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white"
                  />
                  <input
                    type="password"
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                    placeholder="Thibitisha password"
                    autoComplete="new-password"
                    className="min-h-[42px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={changingPass}
                    className="sm:col-span-3 min-h-[44px] bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-60 text-[#0d0d0d] font-bold text-xs rounded-xl cursor-pointer"
                  >
                    {changingPass ? 'Inabadili...' : 'Hifadhi Password Mpya'}
                  </button>
                </form>
                {passMsg && (
                  <p className={`text-xs ${passMsg.ok ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {passMsg.text}
                  </p>
                )}
              </section>
            )}
          </div>
        )}

        {/* ===== ADMIN VERIFICATION CHAT TAB ===== */}
        {tab === 'adminChat' && (
          <div className="max-w-3xl space-y-3">
            <AdminReviewChat
              providerUserId={profile.userId}
              providerName={displayName}
              currentUserId={profile.userId}
              currentUserName={displayName}
              viewerRole="provider"
              onBack={() => setTab('profile')}
              backLabel="Rudi Wasifu"
              onNotify={onNotify}
            />
          </div>
        )}
      </main>
    </div>
  );
};
