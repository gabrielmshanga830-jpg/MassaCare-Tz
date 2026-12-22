import React, { useState } from 'react';
import { formatTsh } from '../data/therapists';
import { Therapist, TherapistService } from '../types/massacare';
import {
  BadgeCheck,
  Clock,
  MapPin,
  MessageSquare,
  Star,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface TherapistCardProps {
  therapist: Therapist;
  onBook: (therapist: Therapist, service?: TherapistService) => void;
  onChat: (therapist: Therapist) => void;
  onOpenReviews: (therapist: Therapist) => void;
}

export const TherapistCard: React.FC<TherapistCardProps> = ({
  therapist,
  onBook,
  onChat,
  onOpenReviews,
}) => {
  const [activePhoto, setActivePhoto] = useState(therapist.photo);
  const [expanded, setExpanded] = useState(false);

  const visibleServices = expanded ? therapist.services : therapist.services.slice(0, 2);
  const startingPrice = Math.min(...therapist.services.map((s) => s.priceTsh));

  return (
    <article className="bg-[#1a1a1a] border border-[#2a2a2a] hover:border-[#D4AF37]/40 transition rounded-2xl overflow-hidden flex flex-col">
      {/* Primary Portrait */}
      <div className="relative aspect-[4/3] w-full bg-[#121212] overflow-hidden">
        <img
          src={activePhoto}
          alt={`${therapist.name} — ${therapist.title}`}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-top transition duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1a1a1a] via-transparent to-black/30" />

        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-serif-brand text-2xl font-semibold text-white leading-tight">
                {therapist.name}
              </h3>
              {therapist.verified && (
                <BadgeCheck className="w-4 h-4 text-[#D4AF37] shrink-0" aria-label="Amethibitishwa" />
              )}
            </div>
            <p className="text-xs text-zinc-200/90 mt-0.5">{therapist.title}</p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[10px] uppercase tracking-wider text-zinc-300">Kuanzia</p>
            <p className="font-mono-num text-sm font-semibold text-[#D4AF37]">
              {formatTsh(startingPrice)}
            </p>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 flex flex-col gap-3.5 flex-1">
        {/* Clean inline metadata with middle dots (zero pill bloat) */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-300">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
            {therapist.area}, {therapist.city}
          </span>
          <span className="text-zinc-600">·</span>
          <button
            type="button"
            onClick={() => onOpenReviews(therapist)}
            className="inline-flex items-center gap-1 hover:text-[#D4AF37] transition cursor-pointer"
          >
            <Star className="w-3.5 h-3.5 fill-[#ffcc00] text-[#ffcc00]" />
            <span className="font-mono-num font-medium text-white">{therapist.rating.toFixed(1)}</span>
            <span className="text-zinc-400">({therapist.reviewCount})</span>
          </button>
          <span className="text-zinc-600">·</span>
          <span className="text-zinc-400">Miaka {therapist.experienceYears}</span>
          <span className="text-zinc-600">·</span>
          <span className="inline-flex items-center gap-1 text-emerald-400/90">
            <Clock className="w-3 h-3" />
            {therapist.responseTime}
          </span>
        </div>

        {/* Gallery thumbnails */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {therapist.gallery.map((item) => {
            const selected = activePhoto === item.url;
            return (
              <button
                key={item.url}
                type="button"
                onClick={() => setActivePhoto(item.url)}
                className={`relative w-16 h-12 rounded-lg overflow-hidden shrink-0 border transition cursor-pointer ${
                  selected ? 'border-[#D4AF37]' : 'border-zinc-800 opacity-70 hover:opacity-100'
                }`}
              >
                <img
                  src={item.url}
                  alt={item.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            );
          })}
        </div>

        {/* Bio */}
        <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">{therapist.bio}</p>

        {/* Service rows */}
        <div className="border-t border-zinc-800 pt-2.5 space-y-2 flex-1">
          {visibleServices.map((svc) => (
            <button
              key={svc.id}
              type="button"
              onClick={() => onBook(therapist, svc)}
              className="w-full text-left flex items-center justify-between gap-3 py-2 px-2.5 rounded-xl bg-[#141414] hover:bg-[#222222] border border-transparent hover:border-[#D4AF37]/30 transition cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-zinc-100 truncate">{svc.name}</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  {svc.durationMin} dk · {svc.specialty}
                </p>
              </div>
              <span className="font-mono-num text-xs font-semibold text-[#D4AF37] shrink-0">
                {formatTsh(svc.priceTsh)}
              </span>
            </button>
          ))}

          {therapist.services.length > 2 && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="w-full py-1 text-[11px] text-zinc-400 hover:text-[#D4AF37] inline-flex items-center justify-center gap-1 transition cursor-pointer"
            >
              <span>
                {expanded
                  ? 'Funga huduma za ziada'
                  : `Ona huduma zote (${therapist.services.length})`}
              </span>
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>

        {/* Action row */}
        <div className="grid grid-cols-5 gap-2 pt-1">
          <button
            type="button"
            onClick={() => onBook(therapist)}
            className="col-span-3 min-h-[44px] bg-[#D4AF37] hover:bg-[#e1be4e] text-[#0d0d0d] font-semibold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>Weka Booking</span>
          </button>
          <button
            type="button"
            onClick={() => onChat(therapist)}
            className="col-span-2 min-h-[44px] bg-[#0a5c3a] hover:bg-[#0d7349] text-white font-semibold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Chat</span>
          </button>
        </div>
      </div>
    </article>
  );
};
