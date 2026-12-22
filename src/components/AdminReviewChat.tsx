import React, { useEffect, useRef, useState } from 'react';
import {
  ensureConversation,
  sendConversationMessage,
  subscribeConversationMessages,
} from '../firebase';
import { ADMIN_REVIEW_THERAPIST_ID, ChatMessage } from '../types/massacare';
import { MessageSquare, Send, ShieldAlert, ShieldCheck } from 'lucide-react';
import { BackButton } from './BackButton';

interface AdminReviewChatProps {
  providerUserId: string;
  providerName: string;
  currentUserId: string;
  currentUserName: string;
  viewerRole: 'provider' | 'admin';
  onBack?: () => void;
  backLabel?: string;
  onNotify?: (msg: string) => void;
}

export const AdminReviewChat: React.FC<AdminReviewChatProps> = ({
  providerUserId,
  providerName,
  currentUserId,
  currentUserName,
  viewerRole,
  onBack,
  backLabel = 'Rudi',
  onNotify,
}) => {
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let unsub: (() => void) | null = null;
    let cancelled = false;

    const init = async () => {
      setError(null);
      try {
        const cid = await ensureConversation({
          clientId: providerUserId,
          clientName: providerName || 'Mtoa Huduma',
          therapistId: ADMIN_REVIEW_THERAPIST_ID,
          therapistName: 'Admin MassaCare Tz',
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
              setError('Imeshindikana kupakia mazungumzo ya uhakiki.');
            }
          }
        );
      } catch {
        if (!cancelled) {
          setConnected(false);
          setError('Imeshindikana kuunganisha chat ya uhakiki na Admin.');
        }
      }
    };

    void init();
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [providerUserId, providerName]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    setError(null);
    setText('');
    try {
      let cid = conversationId;
      if (!cid) {
        cid = await ensureConversation({
          clientId: providerUserId,
          clientName: providerName || 'Mtoa Huduma',
          therapistId: ADMIN_REVIEW_THERAPIST_ID,
          therapistName: 'Admin MassaCare Tz',
        });
        setConversationId(cid);
        setConnected(true);
      }
      await sendConversationMessage({
        conversationId: cid,
        senderId: currentUserId,
        senderName:
          viewerRole === 'admin'
            ? 'Admin MassaCare Tz'
            : currentUserName || providerName || 'Mtoa Huduma',
        role: viewerRole === 'admin' ? 'therapist' : 'client',
        text: clean,
      });
    } catch {
      setError('Ujumbe haukutumwa. Tafadhali jaribu tena.');
      onNotify?.('Ujumbe haukutumwa. Jaribu tena.');
      setText(clean);
    } finally {
      setSending(false);
    }
  };

  const formatTime = (ts: number) =>
    new Date(ts).toLocaleString('sw-TZ', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <div className="bg-[#121212] border border-[#D4AF37]/35 rounded-2xl overflow-hidden flex flex-col min-h-[430px] max-h-[600px]">
      <div className="px-4 py-3 border-b border-zinc-800 bg-[#0b0b0b] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && <BackButton onClick={onBack} label={backLabel} className="min-h-[36px] px-2.5" />}
          <div className="w-9 h-9 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">
              {viewerRole === 'admin'
                ? `Uhakiki: ${providerName}`
                : 'Chat na Admin (Uhakiki wa Akaunti)'}
            </p>
            <p className="text-[11px] text-zinc-400">
              <span className={connected ? 'text-emerald-400' : 'text-zinc-500'}>
                {connected ? 'Live · Mazungumzo ya siri' : 'Inaunganisha...'}
              </span>
            </p>
          </div>
        </div>
      </div>

      <div className="px-4 py-2 bg-[#1c1608] border-b border-[#D4AF37]/25 text-[11px] text-amber-200 leading-relaxed shrink-0">
        {viewerRole === 'admin'
          ? 'Zungumza na mtoa huduma huyu kuthibitisha taarifa, uzoefu, ofisi au picha zake kabla ya kumthibitisha (Approve).'
          : 'Baada ya kuweka taarifa na picha zako, Admin atawasiliana nawe hapa kukukagua na kukuthibitisha uonekane kwa wateja.'}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#0e0e0e]">
        {error && (
          <div className="text-xs text-red-300 bg-red-950/50 border border-red-600/40 rounded-xl px-3 py-2 text-center">
            {error}
          </div>
        )}
        {messages.length === 0 && !error && (
          <div className="h-full flex flex-col items-center justify-center text-center text-zinc-500 space-y-2 py-8">
            <MessageSquare className="w-7 h-7 text-zinc-700" />
            <p className="text-xs">Bado hakuna ujumbe. Anza mazungumzo ya uhakiki hapa chini.</p>
          </div>
        )}
        {messages.map((msg) => {
          if (msg.role === 'system') {
            return (
              <div
                key={msg.id}
                className="mx-auto max-w-[94%] flex items-start gap-2 bg-[#1a1812] border border-[#D4AF37]/30 rounded-xl px-3.5 py-2 text-xs text-amber-200"
              >
                <ShieldAlert className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <p className="leading-relaxed">{msg.text}</p>
              </div>
            );
          }
          const isMine =
            viewerRole === 'admin' ? msg.role === 'therapist' : msg.role === 'client';
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                  isMine
                    ? 'bg-[#D4AF37] text-[#0d0d0d] font-medium rounded-br-sm'
                    : 'bg-[#1f1f1f] text-zinc-100 rounded-bl-sm border border-zinc-800'
                }`}
              >
                <p className="break-words">{msg.text}</p>
              </div>
              <span className="text-[10px] text-zinc-500 mt-1 px-1 font-mono-num">
                {isMine ? 'Wewe' : msg.senderName} · {formatTime(msg.ts)}
              </span>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="p-3 border-t border-zinc-800 bg-[#141414] flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          placeholder={
            viewerRole === 'admin'
              ? 'Muandikie mtoa huduma ujumbe wa uhakiki...'
              : 'Muandikie Admin ujumbe...'
          }
          className="flex-1 min-h-[44px] px-3.5 bg-[#1c1c1c] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500"
        />
        <button
          type="submit"
          disabled={!text.trim() || sending}
          className="min-h-[44px] px-4 bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-40 text-[#0d0d0d] font-semibold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Tuma</span>
        </button>
      </form>
    </div>
  );
};
