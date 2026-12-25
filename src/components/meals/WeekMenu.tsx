import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, FileText, MapPin, ZoomIn } from 'lucide-react';
import { MEALS, currentMealSlot, isUpcomingMeal, mealLabel, useMyRatingFor, useQrMenuDay, useRatingSummary, useTodayMenu } from '@/hooks/useMeals';
import { menuDownloadUrl, menuFileUrl, useWeekMenus } from '@/hooks/useWeekMenu';
import { formatWeek, weekStart } from '@/lib/format';
import { ErrorState } from '@/components/ui/Page';
import { StarPicker, Stars } from '@/components/ui/Stars';
import MealRatingModal from '@/components/meals/MealRatingModal';
import type { MealType, MenuDay } from '@/types';

const VENUE_KEY = 'mc-venue';

export default function WeekMenu() {
  const [params, setParams] = useSearchParams();
  const { data: menus, isPending, isError, refetch } = useWeekMenus();
  const { data: todayMeals } = useTodayMenu();
  const qr = useQrMenuDay();
  const thisWeek = weekStart();
  const nextWeek = weekStart(1);
  const [week, setWeek] = useState(thisWeek);
  const [meal, setMeal] = useState<MealType>(currentMealSlot());
  const [venueId, setVenueId] = useState(() => localStorage.getItem(VENUE_KEY) ?? '');
  const [rating, setRating] = useState<{ day: MenuDay; stars: number } | null>(null);

  // Venues with a menu or a meal to rate. The last one picked is remembered.
  const venues = [...new Map([...(menus ?? []), ...(todayMeals ?? [])].filter((m) => m.venue).map((m) => [m.venue!.id, m.venue!])).values()]
    .sort((a, b) => a.name.localeCompare(b.name));
  const venue = venues.find((v) => v.id === venueId) ?? venues[0];
  const menu = menus?.find((m) => m.week_start === week && m.venue_id === venue?.id);
  const hasNext = menus?.some((m) => m.week_start === nextWeek);

  const day = todayMeals?.find((d) => d.meal === meal && d.venue_id === venue?.id);
  const { data: mine } = useMyRatingFor(day?.id);
  const { data: summary } = useRatingSummary(day?.id);
  const { data: qrRating, isSuccess: qrChecked } = useMyRatingFor(qr.data?.id);

  function clearQr() {
    setParams((p) => { p.delete('qr'); return p; }, { replace: true });
  }

  if (isError) return <ErrorState what="the menu" onRetry={refetch} />;

  return (
    <section aria-label="Mess menu" className="overflow-hidden rounded-3xl bg-primary-900 text-white dark:bg-primary-950">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 md:px-8 md:pt-7">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">{week === thisWeek ? "This week's menu" : "Next week's menu"}</h2>
          <p className="mt-0.5 text-sm text-primary-200">{formatWeek(week)}</p>
        </div>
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

      <div className="px-5 py-5 md:px-8">
        {isPending ? (
          <div className="h-56 animate-pulse rounded-2xl bg-white/10" role="status" aria-label="Loading" />
        ) : !menu ? (
          <div className="py-4">
            <p className="font-display text-xl font-semibold">The menu isn't up yet</p>
            <p className="mt-1 text-sm text-primary-200">The committee posts it here for the whole week.</p>
          </div>
        ) : menu.pages.length ? (
          <div className="space-y-3">
            {menu.pages.map((p, i) => (
              <a key={p} href={menuFileUrl(p)} target="_blank" rel="noreferrer" className="group relative block overflow-hidden rounded-2xl bg-white">
                <img src={menuFileUrl(p)} alt={`Menu for ${formatWeek(menu.week_start)}${menu.pages.length > 1 ? `, page ${i + 1}` : ''}`} loading={i ? 'lazy' : 'eager'} className="min-h-40 w-full" />
                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1.5 rounded-lg bg-ink-950/75 px-2.5 py-1.5 text-xs font-semibold"><ZoomIn className="h-4 w-4" /> Open to zoom</span>
              </a>
            ))}
          </div>
        ) : (
          <a href={menuDownloadUrl(menu)} className="flex items-center gap-4 rounded-2xl bg-white/10 p-4 hover:bg-white/15">
            <FileText className="h-8 w-8 shrink-0 text-warning-400" />
            <span className="min-w-0"><span className="block font-semibold">Open the menu</span><span className="block break-words text-sm text-primary-200">{menu.file_name}</span></span>
          </a>
        )}
        {(hasNext || !!menu?.pages.length) && (
          <div className="mt-3 flex flex-wrap items-center gap-x-5 text-sm font-semibold">
            {hasNext && (
              <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => setWeek(week === thisWeek ? nextWeek : thisWeek)}>
                {week === thisWeek ? "See next week's menu" : "Back to this week's menu"}
              </button>
            )}
            {!!menu?.pages.length && <a href={menuDownloadUrl(menu)} className="inline-flex min-h-11 items-center gap-1.5 underline underline-offset-4"><Download className="h-4 w-4" /> Download</a>}
          </div>
        )}
      </div>

      {day && (
        <div className="bg-black/20 px-5 pb-3 pt-4 md:px-8">
          <h3 className="font-semibold">Rate today's food</h3>
          <div role="group" aria-label="Meal" className="no-scrollbar mt-1 flex gap-5 overflow-x-auto border-b border-white/15 md:gap-7">
            {MEALS.map((m) => (
              <button
                key={m.key} type="button" aria-pressed={meal === m.key} onClick={() => setMeal(m.key)}
                className={`min-h-11 whitespace-nowrap border-b-2 text-sm font-semibold transition-colors focus-visible:ring-inset focus-visible:ring-offset-0 ${
                  meal === m.key ? 'border-warning-400 text-white' : 'border-transparent text-primary-200 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
            {mine ? (
              <p className="flex min-h-11 items-center gap-3 text-sm">Your rating <Stars value={mine.rating} className="h-5 w-5" /></p>
            ) : isUpcomingMeal(meal) ? (
              <p className="flex min-h-11 items-center text-sm text-primary-200">You can rate this once it's served.</p>
            ) : (
              <div className="flex flex-wrap items-center gap-x-4">
                <span className="text-sm font-medium">How was {mealLabel(meal).toLowerCase()}?</span>
                <StarPicker value={0} onPick={(stars) => setRating({ day, stars })} className="h-6 w-6" />
              </div>
            )}
            {!!summary?.rating_count && (
              <p className="text-sm text-primary-200">
                <strong className="text-white">{Number(summary.avg_rating).toFixed(1)}</strong> from {summary.rating_count} rating{summary.rating_count === 1 ? '' : 's'}
              </p>
            )}
          </div>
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
