import React, { useMemo, useState } from 'react';
import { formatTsh } from '../data/therapists';
import { LocationType, Therapist, TherapistService } from '../types/massacare';
import { Calendar, Clock, Home, Building2, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { BackButton } from './BackButton';

interface BookingModalProps {
  therapist: Therapist;
  initialService?: TherapistService;
  defaultCity: string;
  onClose: () => void;
  onConfirm: (payload: {
    therapist: Therapist;
    service: TherapistService;
    date: string;
    timeSlot: string;
    locationType: LocationType;
    address: string;
    notes: string;
  }) => Promise<void>;
}

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  therapist,
  initialService,
  defaultCity,
  onClose,
  onConfirm,
}) => {
  const [serviceId, setServiceId] = useState(
    initialService?.id || therapist.services[0].id
  );
  const [date, setDate] = useState(getTodayIso());
  const [timeSlot, setTimeSlot] = useState(therapist.availableSlots[0]);
  const [locationType, setLocationType] = useState<LocationType>('Studio');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedService = useMemo(
    () => therapist.services.find((s) => s.id === serviceId) || therapist.services[0],
    [serviceId, therapist.services]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!date) {
      setError('Tafadhali chagua tarehe ya huduma.');
      return;
    }
    if (locationType === 'Nyumbani' && address.trim().length < 4) {
      setError('Tafadhali andika mtaa au anwani yako ya nyumbani.');
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm({
        therapist,
        service: selectedService,
        date,
        timeSlot,
        locationType,
        address:
          locationType === 'Studio'
            ? therapist.studioAddress
            : `${address.trim()}, ${defaultCity}`,
        notes: notes.trim(),
      });
    } catch {
      setError('Imeshindikana kuhifadhi booking. Jaribu tena.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Weka booking na ${therapist.name}`}
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] bg-[#141414] border-t sm:border border-[#D4AF37]/35 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-4 border-b border-zinc-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <BackButton onClick={onClose} label="Rudi" />
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#D4AF37]">
                Hifadhi Miadi
              </p>
              <h2 className="font-serif-brand text-2xl font-semibold text-white leading-tight">
                {therapist.name}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full hover:bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white transition cursor-pointer"
            aria-label="Funga"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
          {/* Service select */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-zinc-300">Chagua huduma</label>
            <div className="space-y-2">
              {therapist.services.map((svc) => {
                const active = svc.id === selectedService.id;
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => setServiceId(svc.id)}
                    className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                      active
                        ? 'bg-[#0a5c3a]/25 border-[#D4AF37]'
                        : 'bg-[#1a1a1a] border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-white">{svc.name}</span>
                      <span className="font-mono-num text-sm font-semibold text-[#D4AF37]">
                        {formatTsh(svc.priceTsh)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">
                      {svc.durationMin} dk · {svc.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <Calendar className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Tarehe</span>
              </label>
              <input
                type="date"
                value={date}
                min={getTodayIso()}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[46px] px-3 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Muda</span>
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {therapist.availableSlots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTimeSlot(slot)}
                    className={`min-h-[40px] text-xs font-mono-num rounded-lg border transition cursor-pointer ${
                      timeSlot === slot
                        ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0d0d0d] font-semibold'
                        : 'bg-[#1a1a1a] border-zinc-800 text-zinc-300 hover:border-zinc-600'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Location Type */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-zinc-300">Mahali pa huduma</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLocationType('Studio')}
                className={`min-h-[46px] px-3 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 transition cursor-pointer ${
                  locationType === 'Studio'
                    ? 'bg-[#0a5c3a] border-[#D4AF37] text-white'
                    : 'bg-[#1a1a1a] border-zinc-800 text-zinc-300 hover:border-zinc-600'
                }`}
              >
                <Building2 className="w-4 h-4" />
                <span>Studio</span>
              </button>
              <button
                type="button"
                onClick={() => setLocationType('Nyumbani')}
                className={`min-h-[46px] px-3 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 transition cursor-pointer ${
                  locationType === 'Nyumbani'
                    ? 'bg-[#0a5c3a] border-[#D4AF37] text-white'
                    : 'bg-[#1a1a1a] border-zinc-800 text-zinc-300 hover:border-zinc-600'
                }`}
              >
                <Home className="w-4 h-4" />
                <span>Nyumbani</span>
              </button>
            </div>

            {locationType === 'Studio' ? (
              <p className="text-xs text-zinc-400 px-1">{therapist.studioAddress}</p>
            ) : (
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Mfano: Mikocheni B, karibu na Shoppers Plaza"
                maxLength={140}
                className="w-full min-h-[46px] px-3.5 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500"
              />
            )}
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">
              Maelezo ya ziada (si lazima)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={250}
              placeholder="Mfano: Maumivu ya shingo, napendelea mafuta yasiyo na harufu kali."
              className="w-full p-3 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500 resize-none"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 text-xs text-amber-200 bg-amber-950/50 border border-amber-500/40 rounded-xl p-3">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Summary & Confirm */}
          <div className="border-t border-zinc-800 pt-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-400">
                Jumla ({selectedService.durationMin} dk · {locationType})
              </span>
              <span className="font-mono-num text-lg font-bold text-[#D4AF37]">
                {formatTsh(selectedService.priceTsh)}
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[50px] bg-[#D4AF37] hover:bg-[#e1be4e] disabled:opacity-60 text-[#0d0d0d] font-semibold text-sm rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? 'Inahifadhi...' : 'Thibitisha Booking'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
