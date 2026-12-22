import React, { useEffect, useMemo, useRef, useState } from 'react';
import { formatTsh, THERAPISTS } from '../data/therapists';
import {
  listAllBookings,
  listReviewsForTherapist,
  markConversationReadByProvider,
  sendConversationMessage,
  subscribeConversationMessages,
  subscribeMyProviderProfile,
  subscribeProviderConversations,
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
  LogOut,
  MessageSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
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

type ProviderTab = 'profile' | 'adminChat' | 'inbox' | 'bookings' | 'feedback';

export const ProviderDashboard: React.FC<ProviderDashboardProps> = ({
  profile,
  isAdmin,
  onSwitchRole,
  onLogout,
  onNotify,
}) => {
  const [tab, setTab] = useState<ProviderTab>('profile');
  const [didInitTab, setDidInitTab] = useState(false);
  const [myProviderProfile, setMyProviderProfile] = useState<ProviderProfile | null>(null);
  const [loadedProviderProfile, setLoadedProviderProfile] = useState(false);

  const [linkedTherapistId, setLinkedTherapistId] = useState<string>(
    profile.therapistId || profile.userId
  );
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const [threadMessages, setThreadMessages] = useState<ChatMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [accessNotice, setAccessNotice] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);

  const canAccessProviderData = profile.role === 'therapist' || isAdmin;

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

  // Live subscription to all client conversations
  useEffect(() => {
    if (!canAccessProviderData) return;
    setAccessNotice(null);
    const unsub = subscribeProviderConversations(
      (list) => setConversations(list),
      () =>
        setAccessNotice(
          'Akaunti hii haina ruhusa ya kusoma ujumbe wa wateja. Ingia na akaunti iliyosajiliwa kama Mtoa Huduma / Fundi.'
        )
    );
    return () => unsub();
  }, [canAccessProviderData]);

  // Subscribe to selected conversation messages
  useEffect(() => {
    if (!selectedConv) {
      setThreadMessages([]);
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
  }, [selectedConv]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadMessages.length]);

  // Load incoming bookings & feedback
  useEffect(() => {
    if (!canAccessProviderData) return;
    let active = true;
    const load = async () => {
      setLoadingBookings(true);
      try {
        const all = await listAllBookings();
        if (active) setBookings(all);
      } catch (err) {
        console.warn('Could not load provider bookings:', err);
      } finally {
        if (active) setLoadingBookings(false);
      }
      try {
        const targetId = linkedTherapistId || THERAPISTS[0].id;
        const revs = await listReviewsForTherapist(targetId);
        if (active) setReviews(revs);
      } catch {
        if (active) setReviews([]);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [canAccessProviderData, linkedTherapistId]);

  const visibleConversations = useMemo(() => {
    if (!linkedTherapistId) return conversations;
    return conversations.filter((c) => c.therapistId === linkedTherapistId);
  }, [conversations, linkedTherapistId]);

  const visibleBookings = useMemo(() => {
    if (!linkedTherapistId) return bookings;
    return bookings.filter((b) => b.therapistId === linkedTherapistId);
  }, [bookings, linkedTherapistId]);

  const unreadCount = useMemo(
    () => visibleConversations.filter((c) => c.unreadByProvider).length,
    [visibleConversations]
  );

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = replyText.trim();
    if (!clean || !selectedConv || sendingReply) return;
    setSendingReply(true);
    setReplyText('');
    try {
      await sendConversationMessage({
        conversationId: selectedConv.conversationId,
        senderId: profile.userId,
        senderName: profile.name || selectedConv.therapistName || 'Mtoa Huduma',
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

  const handleUpdateBooking = async (id: string, status: BookingStatus) => {
    try {
      await updateBookingStatus(id, status);
      setBookings((prev) =>
        prev.map((b) => (b.id === id ? { ...b, status, updatedAtMs: Date.now() } : b))
      );
      onNotify(`Booking imewekwa: ${status}`);
    } catch {
      onNotify('Imeshindikana kubadili hali ya booking.');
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
            Akaunti Hii ni ya Mteja
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Akaunti ya <strong>{profile.email}</strong> ilisajiliwa kama Mteja. Ili kutumia Inbox ya Mtoa Huduma / Fundi, tafadhali rudi nyuma na tumia akaunti ya Mtoa Huduma (au ingia kama Mteja).
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onSwitchRole}
              className="w-full min-h-[46px] bg-[#D4AF37] text-[#0d0d0d] font-semibold text-sm rounded-xl cursor-pointer"
            >
              Rudi Kuchagua Jukumu
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="w-full min-h-[44px] border border-zinc-700 text-zinc-300 text-sm rounded-xl cursor-pointer"
            >
              Ondoka (Tumia Akaunti Nyingine)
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
                Mtoa Huduma / Fundi · Inbox Live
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
                  Wasifu & Picha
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

        {/* Therapist filter selector (shown on inbox/bookings/feedback) */}
        {(tab === 'inbox' || tab === 'bookings' || tab === 'feedback') && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#161616] border border-zinc-800 rounded-2xl p-4">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[#D4AF37]">
                Wasifu wa Mtoa Huduma Unaoangalia
              </p>
              <p className="text-[11px] text-zinc-400">
                Chagua akaunti yako kuona ujumbe wa wateja wako binafsi.
              </p>
            </div>
            <select
              value={linkedTherapistId}
              onChange={(e) => {
                setLinkedTherapistId(e.target.value);
                setSelectedConv(null);
              }}
              className="min-h-[42px] px-3 bg-[#0f0f0f] border border-zinc-700 focus:border-[#D4AF37] rounded-xl text-xs text-white"
            >
              <option value={profile.userId}>
                Akaunti Yangu ({myProviderProfile?.name || profile.name})
              </option>
              {isAdmin && <option value="">Wateja Wote ({conversations.length})</option>}
              {THERAPISTS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.city})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#1a1a1a] border border-[#D4AF37]/30 rounded-xl p-4 text-center">
            <p className="font-mono-num text-2xl font-bold text-[#D4AF37]">
              {visibleConversations.length}
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">Wateja Waliokutafuta</p>
          </div>
          <div className="bg-[#1a1a1a] border border-emerald-700/40 rounded-xl p-4 text-center">
            <p className="font-mono-num text-2xl font-bold text-emerald-400">
              {unreadCount}
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">Ujumbe Mpya</p>
          </div>
          <div className="bg-[#1a1a1a] border border-zinc-800 rounded-xl p-4 text-center">
            <p className="font-mono-num text-2xl font-bold text-white">
              {visibleBookings.filter((b) => b.status === 'Imethibitishwa').length}
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">Booking Zinazokuja</p>
          </div>
          <div className="bg-[#1a1a1a] border border-zinc-800 rounded-xl p-4 text-center">
            <p className="font-mono-num text-2xl font-bold text-[#ffcc00]">
              {reviews.length}
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">Maoni / Feedback</p>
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
                label: 'Wasifu & Picha',
                icon: <Camera className="w-4 h-4" />,
              },
              {
                id: 'adminChat',
                label: 'Chat na Admin',
                icon: <ShieldCheck className="w-4 h-4" />,
              },
              {
                id: 'inbox',
                label: `Wateja${unreadCount > 0 ? ` (${unreadCount})` : ''}`,
                icon: <MessageSquare className="w-4 h-4" />,
              },
              {
                id: 'bookings',
                label: `Booking (${visibleBookings.length})`,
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

        {/* ===== INBOX TAB (LIVE TWO-WAY CHAT) ===== */}
        {tab === 'inbox' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[500px]">
            {/* Conversations list */}
            <div
              className={`lg:col-span-4 bg-[#161616] border border-zinc-800 rounded-2xl overflow-hidden flex flex-col ${
                selectedConv ? 'hidden lg:flex' : 'flex'
              }`}
            >
              <div className="px-4 py-3 border-b border-zinc-800 text-xs font-semibold text-zinc-300">
                Orodha ya Wateja ({visibleConversations.length})
              </div>
              {visibleConversations.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-400 space-y-2 flex-1 flex flex-col items-center justify-center">
                  <MessageSquare className="w-7 h-7 text-zinc-600" />
                  <p>Bado hakuna mteja aliyekutumia ujumbe. Ujumbe wote mpya utaonekana hapa moja kwa moja.</p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-800 overflow-y-auto max-h-[520px]">
                  {visibleConversations.map((conv) => {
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
                            <p className="text-[11px] text-[#D4AF37]">
                              Kwa: {conv.therapistName}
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

            {/* Active Chat Thread */}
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
                        Mazungumzo na {selectedConv.therapistName}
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
                      placeholder="Jibu ujumbe wa mteja..."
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

        {/* ===== BOOKINGS TAB ===== */}
        {tab === 'bookings' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <BackButton onClick={() => setTab('inbox')} label="Rudi Inbox" />
            </div>
            {loadingBookings ? (
              <p className="text-sm text-zinc-500 py-8 text-center">Inapakia booking...</p>
            ) : visibleBookings.length === 0 ? (
              <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-400">
                Hakuna booking yoyote bado.
              </div>
            ) : (
              visibleBookings.map((b) => (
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
                        {b.date} · {b.timeSlot} · {b.locationType} · {b.therapistName}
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
                        onClick={() => void handleUpdateBooking(b.id, 'Imekamilika')}
                        className="px-3 min-h-[36px] bg-[#0a5c3a] hover:bg-[#0d7349] text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Kamilisha</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleUpdateBooking(b.id, 'Imeghairiwa')}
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

        {/* ===== FEEDBACK TAB ===== */}
        {tab === 'feedback' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <BackButton onClick={() => setTab('inbox')} label="Rudi Inbox" />
            </div>
            {reviews.length === 0 ? (
              <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-400">
                Hakuna maoni mapya kwa mtaalamu aliyechaguliwa bado.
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

        {/* ===== PROFILE & PHOTOS SETUP TAB ===== */}
        {tab === 'profile' && (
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
        )}

        {/* ===== ADMIN VERIFICATION CHAT TAB ===== */}
        {tab === 'adminChat' && (
          <div className="max-w-3xl space-y-3">
            <AdminReviewChat
              providerUserId={profile.userId}
              providerName={myProviderProfile?.name || profile.name}
              currentUserId={profile.userId}
              currentUserName={myProviderProfile?.name || profile.name}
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
