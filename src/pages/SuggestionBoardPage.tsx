import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bookmark, Loader2, Search } from 'lucide-react';
import { useBookmarks, useSuggestions, type SortMode } from '@/hooks/useSuggestions';
import { useDebounced } from '@/hooks/useDebounced';
import { useInfiniteScrollSentinel } from '@/hooks/useInfiniteScrollSentinel';
import { CATEGORIES } from '@/lib/labels';
import SuggestionCard from '@/components/suggestions/SuggestionCard';
import { EmptyState, ErrorState, PageHeader, Segmented, Skeletons } from '@/components/ui/Page';
import type { SuggestionCategory } from '@/types';

const SORTS: { value: SortMode; label: string }[] = [
  { value: 'trending', label: 'Top' },
  { value: 'newest', label: 'New' },
  { value: 'recently_updated', label: 'Active' },
];

export default function SuggestionBoardPage() {
  const [params, setParams] = useSearchParams();
  const urlQuery = params.get('q') ?? '';
  const [search, setSearch] = useState(urlQuery);
  const [sort, setSort] = useState<SortMode>('trending');
  const [category, setCategory] = useState<SuggestionCategory | 'all'>('all');
  const [savedOnly, setSavedOnly] = useState(false);
  const { data: bookmarks } = useBookmarks();
  const debounced = useDebounced(search);
  const input = useRef<HTMLInputElement>(null);

  // The header search box navigates here with ?q=…
  useEffect(() => { setSearch(urlQuery); }, [urlQuery]);
  const focus = params.has('focus');
  useEffect(() => {
    if (!focus) return;
    input.current?.focus();
    setParams({}, { replace: true });
  }, [focus, setParams]);

  const query = useSuggestions({ sort, category, search: debounced, ids: savedOnly ? bookmarks ?? [] : undefined });
  const suggestions = query.data?.pages.flat();
  const sentinelRef = useInfiniteScrollSentinel(query.fetchNextPage, query.hasNextPage && !query.isFetchingNextPage);
  const filtered = !!debounced || category !== 'all' || savedOnly;

  return (
    <div className="space-y-5">
      <PageHeader title="Suggestions" hint="Vote for what you want changed. The committee looks at the top ones first." />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full md:w-64">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input ref={input} type="search" className="input pl-10" placeholder="Search" aria-label="Search suggestions" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Segmented label="Sort by" value={sort} options={SORTS} onChange={setSort} />
        <select aria-label="Topic" className="input w-auto" value={category} onChange={(e) => setCategory(e.target.value as SuggestionCategory | 'all')}>
          <option value="all">All topics</option>
          {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button type="button" aria-pressed={savedOnly} onClick={() => setSavedOnly((v) => !v)} className={`btn-secondary ${savedOnly ? '!border-primary-500 !text-primary-700 dark:!text-primary-200' : ''}`}>
          <Bookmark className={`h-4 w-4 ${savedOnly ? 'fill-current' : ''}`} /> Saved
        </button>
      </div>

      {query.isPending && <Skeletons count={4} className="h-36" />}
      {query.isError && <ErrorState what="suggestions" onRetry={query.refetch} />}
      {suggestions && !suggestions.length && (
        filtered
          ? <EmptyState title="Nothing matches" hint="Try another word or topic, or post it yourself." />
          : <EmptyState title="No suggestions yet" hint="Use the + button to post the first one." />
      )}

      <div className="space-y-3">{suggestions?.map((s) => <SuggestionCard key={s.id} suggestion={s} />)}</div>

      {query.hasNextPage && (
        <div ref={sentinelRef} className="flex h-12 items-center justify-center">
          {query.isFetchingNextPage && <Loader2 className="h-5 w-5 animate-spin text-primary-600 dark:text-primary-300" />}
        </div>
      )}
    </div>
  );
}
