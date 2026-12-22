import React, { useEffect, useState } from 'react';
import { createReview, listReviewsForTherapist } from '../firebase';
import { Review, Therapist } from '../types/massacare';
import { Star, X, Send, AlertCircle } from 'lucide-react';
import { BackButton } from './BackButton';

interface ReviewsModalProps {
  therapist: Therapist;
  userId: string;
  userName: string;
  onClose: () => void;
}

export const ReviewsModal: React.FC<ReviewsModalProps> = ({
  therapist,
  userId,
  userName,
  onClose,
}) => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      const remote = await listReviewsForTherapist(therapist.id);
      if (active) {
        setReviews(remote);
        setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [therapist.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const text = comment.trim();
    if (text.length < 4) {
      setError('Tafadhali andika maoni mafupi ya angalau herufi 4.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createReview({
        userId,
        authorName: userName,
        therapistId: therapist.id,
        rating,
        comment: text,
      });
      setReviews((prev) => [created, ...prev]);
      setComment('');
      setRating(5);
    } catch {
      setError('Imeshindikana kutuma maoni. Jaribu tena.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Maoni ya ${therapist.name}`}
    >
      <div className="w-full sm:max-w-lg max-h-[88vh] bg-[#141414] border-t sm:border border-[#D4AF37]/35 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-4 border-b border-zinc-800">
          <div className="flex items-center gap-2.5">
            <BackButton onClick={onClose} label="Rudi" />
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#D4AF37]">
                Maoni ya Wateja
              </p>
              <h2 className="font-serif-brand text-2xl font-semibold text-white">
                {therapist.name}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full hover:bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
            aria-label="Funga"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-4 flex-1">
          <form onSubmit={handleSubmit} className="space-y-3 border-b border-zinc-800 pb-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-300">Kiwango chako</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRating(value)}
                    className="p-1 cursor-pointer"
                    aria-label={`Nyota ${value}`}
                  >
                    <Star
                      className={`w-5 h-5 ${
                        value <= rating
                          ? 'fill-[#ffcc00] text-[#ffcc00]'
                          : 'text-zinc-700'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={2}
              maxLength={280}
              placeholder="Andika uzoefu wako wa huduma..."
              className="w-full p-3 bg-[#1a1a1a] border border-zinc-700 focus:border-[#D4AF37] focus:outline-none rounded-xl text-sm text-white placeholder:text-zinc-500 resize-none"
            />

            {error && (
              <div className="flex items-center gap-2 text-xs text-amber-300">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] bg-[#0a5c3a] hover:bg-[#0d7349] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Inatuma...' : 'Tuma Maoni'}</span>
            </button>
          </form>

          {loading ? (
            <p className="text-sm text-zinc-500 text-center py-6">Inapakia maoni...</p>
          ) : reviews.length === 0 ? (
            <p className="text-sm text-zinc-500 text-center py-6">
              Bado hakuna maoni mapya. Kuwa wa kwanza kushiriki uzoefu wako.
            </p>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-[#1a1a1a] border border-zinc-800 rounded-xl p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-white">
                      {rev.authorName}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-[#ffcc00] font-mono-num">
                      <Star className="w-3.5 h-3.5 fill-[#ffcc00]" />
                      {rev.rating}.0
                    </span>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
