import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Star, X } from 'lucide-react';
import type { MenuDay } from '@/types';
import { useSubmitRating } from '@/hooks/useMeals';

const MEAL_LABEL: Record<string, string> = {
  breakfast: 'Breakfast', lunch: 'Lunch', snacks: 'Snacks', dinner: 'Dinner',
};

export default function MealRatingModal({ menuDay, onClose, onSkip }: {
  menuDay: MenuDay;
  onClose: () => void;
  onSkip: () => void;
}) {
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState('');
  const submitRating = useSubmitRating();

  async function handleSubmit() {
    if (rating === 0) return;
    await submitRating.mutateAsync({ menuDayId: menuDay.id, rating, comment });
    onClose();
  }

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-sm md:items-center"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      >
        <motion.div
          className="card w-full max-w-sm p-6 md:mx-4"
          initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }}
          transition={{ type: 'spring', damping: 24, stiffness: 300 }}
        >
          <div className="mb-4 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-primary-600">Rate your meal</p>
              <h2 className="font-display text-lg font-bold">How was today's {MEAL_LABEL[menuDay.meal]}?</h2>
            </div>
            <button onClick={onSkip} className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mb-5 flex justify-center gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                onClick={() => setRating(n)}
                onMouseEnter={() => setHovered(n)}
                onMouseLeave={() => setHovered(0)}
                className="transition active:scale-90"
              >
                <Star
                  className={`h-9 w-9 ${
                    (hovered || rating) >= n ? 'fill-warning-500 text-warning-500' : 'text-slate-300 dark:text-slate-700'
                  }`}
                />
              </button>
            ))}
          </div>

          <textarea
            className="input mb-4 resize-none"
            rows={2}
            placeholder="Anything you'd like to add? (optional)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />

          <div className="flex gap-3">
            <button onClick={onSkip} className="btn-secondary flex-1">Skip</button>
            <button onClick={handleSubmit} disabled={rating === 0 || submitRating.isPending} className="btn-primary flex-1">
              {submitRating.isPending ? 'Submitting…' : 'Submit'}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
