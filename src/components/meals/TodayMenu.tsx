import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapPin, Sparkles } from 'lucide-react';
import {
  MEALS, currentMealSlot, isUpcomingMeal, mealLabel, useMyRatingFor, useQrMenuDay, useRatingSummary, useTodayMenu,
} from '@/hooks/useMeals';
import { formatDay, localDate } from '@/lib/format';
import { ErrorState } from '@/components/ui/Page';
import { StarPicker, Stars } from '@/components/ui/Stars';
import MealRatingModal from '@/components/meals/MealRatingModal';
import type { MealType, MenuDay } from '@/types';

const VENUE_KEY = 'mc-venue';

export default function TodayMenu() {
  const [params, setParams] = useSearchParams();
  const { data: menu, isPending, isError, refetch } = useTodayMenu();
  const qr = useQrMenuDay();
  const [meal, setMeal] = useState<MealType>(currentMealSlot());
  const [venueId, setVenueId] = useState(() => localStorage.getItem(VENUE_KEY) ?? '');
  const [rating, setRating] = useState<{ day: MenuDay; stars: number } | null>(null);

  // Venues that have a menu today. The last one picked is remembered.
  const venues = [...new Map((menu ?? []).filter((d) => d.venue).map((d) => [d.venue!.id, d.venue!])).values()]
    .sort((a, b) => a.name.localeCompare(b.name));
  const venue = venues.find((v) => v.id === venueId) ?? venues[0];
  const day = menu?.find((d) => d.meal === meal && (!venue || d.venue_id === venue.id));
  const upcoming = isUpcomingMeal(meal);

  const { data: mine } = useMyRatingFor(day?.id);
  const { data: summary } = useRatingSummary(day?.id);
  const { data: qrRating, isSuccess: qrChecked } = useMyRatingFor(qr.data?.id);

  function clearQr() {
    setParams((p) => { p.delete('qr'); return p; }, { replace: true });
  }

  if (isError) return <ErrorState what="today's menu" onRetry={refetch} />;

  return (
    <section aria-label="Today's menu" className="overflow-hidden rounded-3xl bg-primary-900 text-white dark:bg-primary-950">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 md:px-8 md:pt-7">
        <p className="text-sm font-medium text-primary-200">{formatDay(localDate())}</p>
        {venues.length > 1 && (
          <label className="flex items-center gap-1.5 rounded-lg bg-white/10 pl-2.5 text-sm">
            <MapPin className="h-4 w-4 text-primary-200" />
            <span className="sr-only">Venue</span>
            <select
              className="min-h-9 cursor-pointer rounded-lg border-0 bg-transparent pr-2 font-medium [&>option]:text-ink-900"
              value={venue?.id}
              onChange={(e) => { setVenueId(e.target.value); localStorage.setItem(VENUE_KEY, e.target.value); }}
            >
              {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </label>
        )}
      </div>

      <div role="group" aria-label="Meal" className="no-scrollbar mt-4 flex gap-5 overflow-x-auto border-b border-white/15 px-5 md:gap-7 md:px-8">
        {MEALS.map((m) => (
          <button
            key={m.key}
            type="button"
            aria-pressed={meal === m.key}
            onClick={() => setMeal(m.key)}
            className={`min-h-11 whitespace-nowrap border-b-2 text-sm font-semibold transition-colors focus-visible:ring-inset focus-visible:ring-offset-0 ${
              meal === m.key ? 'border-warning-400 text-white' : 'border-transparent text-primary-200 hover:text-white'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="min-h-48 px-5 py-6 md:px-8 md:py-8">
        {isPending ? (
          <div className="space-y-3" role="status" aria-label="Loading">
            <div className="h-8 w-2/3 animate-pulse rounded-lg bg-white/10" /><div className="h-8 w-1/2 animate-pulse rounded-lg bg-white/10" />
          </div>
        ) : day?.items?.length ? (
          <>
            {day.is_festival && (
              <p className="mb-3 inline-flex items-center gap-1.5 rounded-md bg-warning-400 px-2 py-0.5 text-sm font-semibold text-primary-950"><Sparkles className="h-4 w-4" /> Special menu</p>
            )}
            <ul className="space-y-1.5">
              {day.items.map((item) => (
                <li key={item.id}>
                  <span className="font-display text-2xl font-semibold leading-tight tracking-tight md:text-3xl">{item.name}</span>
                  {item.description && <span className="block text-sm text-primary-200">{item.description}</span>}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div>
            <p className="font-display text-2xl font-semibold">{mealLabel(meal)} menu isn't up yet</p>
            <p className="mt-1 text-sm text-primary-200">The committee posts it here. Try another meal in the meantime.</p>
          </div>
        )}
      </div>

      {!!day?.items?.length && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-black/20 px-5 py-3 md:px-8">
          {mine ? (
            <p className="flex min-h-11 items-center gap-3 text-sm">Your rating <Stars value={mine.rating} className="h-5 w-5" /></p>
          ) : upcoming ? (
            <p className="flex min-h-11 items-center text-sm text-primary-200">You can rate this once it's served.</p>
          ) : (
            <div className="flex flex-wrap items-center gap-x-4">
              <span className="text-sm font-medium">How was it?</span>
              <StarPicker value={0} onPick={(stars) => setRating({ day, stars })} className="h-6 w-6" />
            </div>
          )}
          {!!summary?.rating_count && (
            <p className="text-sm text-primary-200">
              <strong className="text-white">{Number(summary.avg_rating).toFixed(1)}</strong> from {summary.rating_count} rating{summary.rating_count === 1 ? '' : 's'}
            </p>
          )}
        </div>
      )}

      {params.has('qr') && qr.isError && (
        <p role="alert" className="bg-danger-600 px-5 py-3 text-sm md:px-8">
          {qr.error.message} <button type="button" className="font-semibold underline" onClick={clearQr}>Dismiss</button>
        </p>
      )}
      {qr.data && qrChecked && !qrRating && <MealRatingModal menuDay={qr.data} onClose={clearQr} />}
      {rating && <MealRatingModal menuDay={rating.day} initialStars={rating.stars} onClose={() => setRating(null)} />}
    </section>
  );
}
