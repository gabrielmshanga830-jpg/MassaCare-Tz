import React, { useEffect, useRef, useState } from 'react';
import {
  createProblemReport,
  createReview,
  ensureConversation,
  postSystemMessageToConversation,
  sendConversationMessage,
  subscribeConversationMessages,
} from '../firebase';
import {
  ChatMessage,
  PROBLEM_CATEGORIES,
  Therapist,
} from '../types/massacare';
import {
  AlertTriangle,
  BadgeCheck,
  CalendarPlus,
  Clock,
  PhoneCall,
  Send,
  ShieldAlert,
  Star,
  X,
} from 'lucide-react';
import { BackButton } from './BackButton';

interface ChatDrawerProps {
  therapist: Therapist;
  userId: string;
  userName: string;
  onClose: () => void;
  onQuickBook: (therapist: Therapist) => void;
  onChooseTime: (therapist: Therapist) => void;
  onNotify?: (message: string) => void;
  adminPhoneDisplay?: string;
}

const DEFAULT_ADMIN_PHONE_DISPLAY = '+255 712 345 678';

export const ChatDrawer: React.FC<ChatDrawerProps> = ({
  therapist,
  userId,
  userName,
  onClose,
  onQuickBook,
  onChooseTime,
  onNotify,
  adminPhoneDisplay,
}) => {
  const effectivePhoneDisplay =
    adminPhoneDisplay?.trim() || DEFAULT_ADMIN_PHONE_DISPLAY;
  const effectivePhoneTel = `tel:${effectivePhoneDisplay.replace(/[^+\d]/g, '') || '+255712345678'}`;
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [connected, setConnected] = useState(false);
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const [activeModal, setActiveModal] = useState<
    null | 'feedback' | 'problem' | 'callAdmin'
  >(null);

  // Feedback form state
  const [feedbackStars, setFeedbackStars] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  // Problem report form state
  const [problemType, setProblemType] = useState<string>(PROBLEM_CATEGORIES[0]);
  const [problemText, setProblemText] = useState('');
  const [problemSubmitting, setProblemSubmitting] = useState(false);
  const [problemError, setProblemError] = useState<string | null>(null);

  useEffect(() => {
    let unsub: (() => void) | null = null;
    let cancelled = false;

    const init = async () => {
      setChatError(null);
      try {
        const cid = await ensureConversation({
          clientId: userId,
          clientName: userName,
          therapistId: therapist.id,
          therapistName: therapist.name,
        });
        if (cancelled) return;
        setConversationId(cid);
        setConnected(true);
        unsub = subscribeConversationMessages(
          cid,
          (list) => {
            if (!cancelled) setMessages(list);
          },
          () => {
            if (!cancelled) {
              setConnected(false);
              setChatError('Imeshindikana kupakia ujumbe. Jaribu kufunga na kufungua tena.');
            }
          }
        );
      } catch {
        if (!cancelled) {
          setConnected(false);
          setChatError('Imeshindikana kuunganisha mazungumzo. Hakikisha umeingia kwenye akaunti.');
        }
      }
    };

    void init();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [therapist.id, therapist.name, userId, userName]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendMessage = async (content: string) => {
    const clean = content.trim();
    if (!clean || sending) return;
    setSending(true);
    setChatError(null);
    setText('');
    try {
      let cid = conversationId;
      if (!cid) {
        cid = await ensureConversation({
          clientId: userId,
          clientName: userName,
          therapistId: therapist.id,
          therapistName: therapist.name,
        });
        setConversationId(cid);
        setConnected(true);
      }
      await sendConversationMessage({
        conversationId: cid,
        senderId: userId,
        senderName: userName,
        role: 'client',
        text: clean,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('permission-denied') || msg.includes('PERMISSION_DENIED')) {
        setChatError('Ruhusa ya kutuma ujumbe imezuiwa. Hakikisha umeingia kwenye akaunti na jaribu tena.');
      } else if (msg.includes('offline')) {
        setChatError('Hakuna mtandao kwa sasa. Angalia intaneti yako kisha jaribu tena.');
      } else if (msg.includes('Quota exceeded')) {
        setChatError('Kikomo cha database kimefikiwa kwa leo. Jaribu tena baadaye.');
      } else {
        setChatError('Ujumbe haukutumwa. Tafadhali jaribu tena.');
      }
      setText(clean);
    } finally {
      setSending(false);
    }
  };

  const handleSubmitChat = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(text);
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);
    const comment = feedbackText.trim();
    if (comment.length < 4) {
      setFeedbackError('Tafadhali andika maoni mafupi ya angalau herufi 4.');
      return;
    }

    setFeedbackSubmitting(true);
    try {
      await createReview({
        userId,
        authorName: userName,
        therapistId: therapist.id,
        rating: feedbackStars,
        comment,
      });
      if (conversationId) {
        await postSystemMessageToConversation(
          conversationId,
          `Feedback yako (${feedbackStars}/5) imetumwa kwa Admin na ${therapist.name}.`
        );
      }
      onNotify?.(`Feedback yako kwa ${therapist.name} imetumwa.`);
      setFeedbackText('');
      setFeedbackStars(5);
      setActiveModal(null);
    } catch {
      setFeedbackError('Imeshindikana kutuma feedback. Tafadhali jaribu tena.');
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  const handleSubmitProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblemError(null);
    const details = problemText.trim();
    if (details.length < 6) {
      setProblemError('Tafadhali eleza tatizo kwa undani kidogo (angalau herufi 6).');
      return;
    }

    setProblemSubmitting(true);
    try {
      await createProblemReport({
        userId,
        reporterName: userName,
        therapistId: therapist.id,
        therapistName: therapist.name,
        category: problemType,
        details,
      });
      if (conversationId) {
        await postSystemMessageToConversation(
          conversationId,
          `Ripoti yako ("${problemType}") imepokelewa na Admin wa MassaCare Tz.`
        );
      }
      onNotify?.('Ripoti yako imetumwa kwa Admin sasa hivi.');
      setProblemText('');
      setProblemType(PROBLEM_CATEGORIES[0]);
      setActiveModal(null);
    } catch {
      setProblemError('Imeshindikana kutuma ripoti. Tafadhali jaribu tena au mpigie Admin.');
    } finally {
      setProblemSubmitting(false);
    }
  };

  const formatTime = (ts: number) =>
    new Date(ts).toLocaleTimeString('sw-TZ', { hour: '2-digit', minute: '2-digit' });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Chat na ${therapist.name}`}
    >
      <div className="relative w-full sm:max-w-lg h-[94vh] sm:h-[690px] bg-[#121212] border-t sm:border border-[#D4AF37]/35 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden">
        {/* Chat Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-3 border-b border-zinc-800 bg-[#0b0b0b] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BackButton onClick={onClose} label="Rudi" />
            <img
              src={therapist.photo}
              alt={therapist.name}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover object-top border border-[#D4AF37]/50 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <h2 className="text-sm font-semibold text-white truncate">
                  {therapist.name}
                </h2>
                <BadgeCheck className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              </div>
              <p className="text-[11px] text-zinc-400 truncate">
                {therapist.city} ·{' '}
                <span className={connected ? 'text-emerald-400' : 'text-zinc-500'}>
                  {connected ? 'Imehifadhiwa Live' : 'Inaunganisha...'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveModal('problem')}
              className="min-h-[36px] px-2.5 bg-[#991b1b] hover:bg-[#b91c1c] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1 transition cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Report</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg hover:bg-zinc-800 flex items-center justify-center text-zinc-300 hover:text-white transition cursor-pointer"
              aria-label="Funga chat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Compact Bilingual Safety Banner */}
        <div className="px-3.5 py-2 bg-[#241400] border-b border-amber-600/35 text-center space-y-0.5 shrink-0">
          <p className="text-[11px] font-semibold text-[#ffcc00] leading-snug">
            Usitume namba / WhatsApp / PIN. Mkutano wa kwanza: Hotel / Lodge au ofisi rasmi.
          </p>
          <p className="text-[10px] text-zinc-300">
            First meeting: agreed Hotel / Lodge or Provider&apos;s Office · Malipo mtaelewana kwenye Chat.
          </p>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#0e0e0e]">
          {chatError && (
            <div className="text-xs text-red-300 bg-red-950/50 border border-red-600/40 rounded-xl px-3 py-2 text-center">
              {chatError}
            </div>
          )}
          {messages.map((msg) => {
            if (msg.role === 'system') {
              return (
                <div
                  key={msg.id}
                  className="mx-auto max-w-[94%] flex items-start gap-2 bg-[#1a1812] border border-[#D4AF37]/30 rounded-xl px-3.5 py-2 text-xs text-amber-200/95"
                >
                  <ShieldAlert className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{msg.text}</p>
                </div>
              );
            }

            const isMe = msg.senderId === userId;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                    isMe
                      ? 'bg-[#0a5c3a] text-white rounded-br-sm'
                      : 'bg-[#1f1f1f] text-zinc-100 rounded-bl-sm border border-[#D4AF37]/30'
                  }`}
                >
                  <p className="break-words">{msg.text}</p>
                </div>
                <span className="text-[10px] text-zinc-500 mt-1 px-1 font-mono-num">
                  {isMe ? 'Wewe' : msg.senderName} · {formatTime(msg.ts)}
                </span>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {/* Feedback + Problem + Admin Action Bar */}
        <div className="grid grid-cols-3 gap-1.5 px-3 py-2 bg-[#111111] border-t border-zinc-800 shrink-0">
          <button
            type="button"
            onClick={() => {
              setFeedbackError(null);
              setActiveModal('feedback');
            }}
            className="min-h-[40px] px-1.5 bg-[#D4AF37] hover:bg-[#e1be4e] text-[#0d0d0d] text-[11px] font-semibold rounded-xl flex items-center justify-center gap-1 transition cursor-pointer"
          >
            <Star className="w-3.5 h-3.5 fill-[#0d0d0d]" />
            <span>Feedback</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setProblemError(null);
              setActiveModal('problem');
            }}
            className="min-h-[40px] px-1.5 bg-[#991b1b] hover:bg-[#b91c1c] text-white text-[11px] font-semibold rounded-xl flex items-center justify-center gap-1 transition cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Tatizo</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('callAdmin')}
            className="min-h-[40px] px-1.5 bg-[#dc2626] hover:bg-[#ef4444] text-white text-[11px] font-semibold rounded-xl flex items-center justify-center gap-1 transition cursor-pointer shadow-[0_0_12px_rgba(220,38,38,0.45)]"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Admin</span>
          </button>
        </div>

        {/* Input Row */}
        <form
          onSubmit={handleSubmitChat}
          className="px-3 pt-1 pb-2 bg-[#141414] flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder="Andika ujumbe wako hapa..."
            className="flex-1 min-h-[44px] px-3.5 bg-[#1c1c1c] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500"
          />
          <button
            type="submit"
            disabled={!text.trim() || sending}
            className="min-h-[44px] px-4 bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-40 text-[#0d0d0d] font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
            aria-label="Tuma ujumbe"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Tuma</span>
          </button>
        </form>

        {/* Bottom Quick-Book Row */}
        <div className="px-3 pb-3 pt-1 bg-[#141414] grid grid-cols-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onQuickBook(therapist)}
            className="min-h-[42px] bg-[#0a5c3a] hover:bg-[#0d7349] text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>BOOK SASA</span>
          </button>
          <button
            type="button"
            onClick={() => onChooseTime(therapist)}
            className="min-h-[42px] bg-[#1e1e1e] hover:bg-[#2a2a2a] border border-zinc-700 text-zinc-100 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Clock className="w-4 h-4 text-[#D4AF37]" />
            <span>Chagua Muda</span>
          </button>
        </div>

        {/* FEEDBACK MODAL */}
        {activeModal === 'feedback' && (
          <div className="absolute inset-0 z-20 bg-black/85 flex items-center justify-center p-4">
            <form
              onSubmit={handleSubmitFeedback}
              className="w-full max-w-sm bg-[#161616] border border-[#D4AF37]/50 rounded-2xl p-5 space-y-3.5 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2">
                <BackButton onClick={() => setActiveModal(null)} label="Rudi Chat" />
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
                  aria-label="Funga feedback"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div>
                <h3 className="font-serif-brand text-2xl font-semibold text-[#D4AF37] leading-tight">
                  Toa Feedback
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Kwa: {therapist.name} ({therapist.city})
                </p>
              </div>

              <div className="space-y-1">
                <label className="block text-xs text-zinc-300">Kiwango cha huduma</label>
                <select
                  value={feedbackStars}
                  onChange={(e) => setFeedbackStars(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
                >
                  <option value={5}>5/5 - Bora sana</option>
                  <option value={4}>4/5 - Nzuri</option>
                  <option value={3}>3/5 - Wastani</option>
                  <option value={2}>2/5 - Mbaya</option>
                  <option value={1}>1/5 - Mbaya sana</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs text-zinc-300">Maelezo yako</label>
                <textarea
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  rows={3}
                  maxLength={280}
                  placeholder="Umefurahia huduma? Mfano: Fundi alikuwa mzuri, alifika kwa wakati, ofisi safi..."
                  className="w-full p-3 bg-[#101010] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500 resize-none"
                />
              </div>

              {feedbackError && (
                <p className="text-xs text-amber-300">{feedbackError}</p>
              )}

              <button
                type="submit"
                disabled={feedbackSubmitting}
                className="w-full min-h-[46px] bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-60 text-[#0d0d0d] font-semibold text-xs rounded-xl transition cursor-pointer"
              >
                {feedbackSubmitting
                  ? 'Inatuma...'
                  : 'TUMA FEEDBACK KWA ADMIN NA FUNDI'}
              </button>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-full min-h-[40px] bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 text-xs font-medium rounded-xl cursor-pointer"
              >
                Funga
              </button>
            </form>
          </div>
        )}

        {/* PROBLEM REPORT MODAL */}
        {activeModal === 'problem' && (
          <div className="absolute inset-0 z-20 bg-black/85 flex items-center justify-center p-4">
            <form
              onSubmit={handleSubmitProblem}
              className="w-full max-w-sm bg-[#161616] border border-red-600/70 rounded-2xl p-5 space-y-3.5 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2">
                <BackButton onClick={() => setActiveModal(null)} label="Rudi Chat" />
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
                  aria-label="Funga ripoti"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <h3 className="font-serif-brand text-2xl font-semibold text-red-400 leading-tight">
                Ripoti Tatizo / Problem
              </h3>

              <p className="text-xs text-zinc-300 leading-relaxed">
                Kuna tatizo lolote? Fundi hakufika? Alikudanganya? Sehemu haikuwa salama? Tuambie, Admin atashughulikia sasa hivi.
              </p>

              <div className="space-y-1">
                <label className="block text-xs text-zinc-300">Aina ya tatizo</label>
                <select
                  value={problemType}
                  onChange={(e) => setProblemType(e.target.value)}
                  className="w-full min-h-[44px] px-3 bg-[#101010] border border-zinc-700 focus:border-red-500 focus:outline-none rounded-xl text-sm text-white"
                >
                  {PROBLEM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs text-zinc-300">Eleza tatizo kwa undani</label>
                <textarea
                  value={problemText}
                  onChange={(e) => setProblemText(e.target.value)}
                  rows={3}
                  maxLength={480}
                  placeholder="Andika kilichotokea ili Admin akusaidie haraka..."
                  className="w-full p-3 bg-[#101010] border border-zinc-700 focus:border-red-500 focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500 resize-none"
                />
              </div>

              {problemError && (
                <p className="text-xs text-red-300">{problemError}</p>
              )}

              <button
                type="submit"
                disabled={problemSubmitting}
                className="w-full min-h-[46px] bg-[#b91c1c] hover:bg-[#dc2626] disabled:opacity-60 text-white font-semibold text-xs rounded-xl transition cursor-pointer"
              >
                {problemSubmitting ? 'Inatuma...' : 'TUMA KWA ADMIN SASA'}
              </button>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-full min-h-[40px] bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 text-xs font-medium rounded-xl cursor-pointer"
              >
                Funga
              </button>
            </form>
          </div>
        )}

        {/* CALL ADMIN MODAL */}
        {activeModal === 'callAdmin' && (
          <div className="absolute inset-0 z-20 bg-black/88 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#161616] border border-red-600 rounded-2xl p-5 space-y-4 text-center shadow-2xl">
              <div className="flex justify-start">
                <BackButton onClick={() => setActiveModal(null)} label="Rudi Chat" />
              </div>
              <div className="space-y-1">
                <h3 className="font-serif-brand text-2xl font-semibold text-red-500 leading-tight">
                  KUMPIGIA ADMIN - DHARURA
                </h3>
                <p className="text-xs text-zinc-200 leading-relaxed">
                  Una uhakika unataka kumpigia Admin sasa hivi kwa dharura?
                </p>
                <p className="text-[11px] text-zinc-400">
                  Are you sure you want to call Admin now for emergency?
                </p>
              </div>

              <div className="bg-[#101010] border border-zinc-800 rounded-xl p-4 space-y-1">
                <p className="text-xs font-semibold text-zinc-200">
                  Admin - MassaCare Tz
                </p>
                <p className="font-mono-num text-xl font-bold text-[#ffcc00] tracking-wide">
                  {effectivePhoneDisplay}
                </p>
                <p className="text-[11px] text-zinc-400">
                  Atapokea mara moja - 24/7
                </p>
              </div>

              <a
                href={effectivePhoneTel}
                className="w-full min-h-[50px] bg-[#dc2626] hover:bg-[#ef4444] text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition"
              >
                <PhoneCall className="w-4 h-4" />
                <span>PIGA SIMU SASA</span>
              </a>

              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-full min-h-[42px] bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 text-xs font-medium rounded-xl cursor-pointer"
              >
                Ghairi / Funga
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
