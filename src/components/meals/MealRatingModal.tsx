import { useState } from 'react';
import { mealLabel, useSubmitRating } from '@/hooks/useMeals';
import Modal from '@/components/ui/Modal';
import { StarPicker } from '@/components/ui/Stars';
import type { MenuDay } from '@/types';

const WORDS = ['Tap a star', 'Bad', 'Not great', 'Okay', 'Good', 'Loved it'];

export default function MealRatingModal({ menuDay, initialStars = 0, onClose }: { menuDay: MenuDay; initialStars?: number; onClose: () => void }) {
  const [rating, setRating] = useState(initialStars);
  const [comment, setComment] = useState('');
  const submit = useSubmitRating();

  return (
    <Modal title={`Rate ${mealLabel(menuDay.meal).toLowerCase()}`} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); submit.mutate({ menuDayId: menuDay.id, rating, comment }, { onSuccess: onClose }); }}>
        <p className="muted text-sm">{[menuDay.venue?.name, menuDay.items?.map((i) => i.name).join(', ')].filter(Boolean).join(' · ')}</p>
        <div className="my-4 flex flex-wrap items-center gap-x-4">
          <StarPicker value={rating} onPick={setRating} />
          <span className="font-medium" aria-live="polite">{WORDS[rating]}</span>
        </div>
        <label htmlFor="rating-comment" className="label">Anything to add? (optional)</label>
        <textarea id="rating-comment" className="input resize-none" rows={3} maxLength={500} placeholder="e.g. dal was cold by 1:30" value={comment} onChange={(e) => setComment(e.target.value)} />
        <p className="muted mt-1.5 text-xs">Other students only see the average. The committee reads the comments.</p>
        <button type="submit" disabled={rating === 0 || submit.isPending} className="btn-primary mt-4 w-full">{submit.isPending ? 'Saving…' : 'Submit rating'}</button>
      </form>
    </Modal>
  );
}
