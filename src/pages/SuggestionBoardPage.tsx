import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useSuggestions, SortMode } from '@/hooks/useSuggestions';
import { useInfiniteScrollSentinel } from '@/hooks/useInfiniteScrollSentinel';
import SuggestionCard from '@/components/suggestions/SuggestionCard';
import type { SuggestionCategory } from '@/types';

const SORTS: { value: SortMode; label: string }[] = [
  { value: 'trending', label: 'Trending' },
  { value: 'newest', label: 'Newest' },
  { value: 'most_upvoted', label: 'Most Upvoted' },
  { value: 'recently_updated', label: 'Recently Updated' },
];

const CATEGORIES: { value: SuggestionCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'food_breakfast', label: 'Breakfast' },
  { value: 'food_lunch', label: 'Lunch' },
  { value: 'food_dinner', label: 'Dinner' },
  { value: 'food_snacks', label: 'Snacks' },
  { value: 'facilities_cleanliness', label: 'Cleanliness' },
  { value: 'facilities_staff', label: 'Staff' },
  { value: 'facilities_infrastructure', label: 'Infrastructure' },
  { value: 'facilities_water', label: 'Water' },
  { value: 'other', label: 'Other' },
];

export default function SuggestionBoardPage() {
  const [params] = useSearchParams();
  const [sort, setSort] = useState<SortMode>('trending');
  const [category, setCategory] = useState<SuggestionCategory | 'all'>('all');
  const search = params.get('q') ?? '';
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useSuggestions({ sort, category, search });
  const suggestions = data?.pages.flat();
  const sentinelRef = useInfiniteScrollSentinel(() => fetchNextPage(), !!hasNextPage && !isFetchingNextPage);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold">Suggestion Board</h1>
        <p className="text-sm text-slate-500">Vote up what you want to see changed. The committee reviews the top ideas every week.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {SORTS.map((s) => (
            <button
              key={s.value}
              onClick={() => setSort(s.value)}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                sort === s.value ? 'bg-white shadow-softer dark:bg-slate-700' : 'text-slate-500'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <select className="input w-auto" value={category} onChange={(e) => setCategory(e.target.value as any)}>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-28 w-full" />)}
        </div>
      )}

      {!isLoading && !suggestions?.length && (
        <div className="card p-10 text-center text-sm text-slate-500">
          No suggestions here yet — be the first to share one.
        </div>
      )}

      <div className="space-y-3">
        {suggestions?.map((s) => <SuggestionCard key={s.id} suggestion={s} />)}
      </div>

      {hasNextPage && (
        <div ref={sentinelRef} className="flex justify-center py-4">
          {isFetchingNextPage && <Loader2 className="h-5 w-5 animate-spin text-primary-600" />}
        </div>
      )}
    </div>
  );
}
