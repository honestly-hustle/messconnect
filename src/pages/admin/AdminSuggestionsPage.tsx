import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, GitMerge, Pin, PinOff, Trash2 } from 'lucide-react';
import { exportToCsv, useAdminSuggestions, useMergeSuggestion, usePostAuthors, useTogglePinSuggestion, useUpdateSuggestionStatus } from '@/hooks/useAdmin';
import { useDeleteSuggestion, useSuggestions } from '@/hooks/useSuggestions';
import { useDebounced } from '@/hooks/useDebounced';
import { CATEGORY, SUGGESTION_STATUS } from '@/lib/labels';
import { timeAgo } from '@/lib/format';
import { SuggestionBadges } from '@/components/suggestions/SuggestionCard';
import Modal from '@/components/ui/Modal';
import { EmptyState, ErrorState, PageHeader, Segmented, Skeletons } from '@/components/ui/Page';
import type { Suggestion, SuggestionStatus } from '@/types';

const STATUSES = Object.keys(SUGGESTION_STATUS) as SuggestionStatus[];

export default function AdminSuggestionsPage() {
  const [filter, setFilter] = useState<SuggestionStatus | 'all'>('all');
  const { data: suggestions, isPending, isError, refetch } = useAdminSuggestions(filter);
  const { data: authors } = usePostAuthors(suggestions?.map((s) => s.id) ?? []);
  const updateStatus = useUpdateSuggestionStatus();
  const togglePin = useTogglePinSuggestion();
  const remove = useDeleteSuggestion();
  const [merging, setMerging] = useState<Suggestion | null>(null);

  function handleExport() {
    exportToCsv('suggestions.csv', (suggestions ?? []).map((s) => ({
      title: s.title, description: s.description ?? '', category: CATEGORY[s.category], status: s.status,
      upvotes: s.upvote_count, downvotes: s.downvote_count, author: s.is_anonymous ? 'Anonymous' : s.author?.name ?? '', created_at: s.created_at,
    })));
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Suggestions" hint="The author is notified when you accept, finish or turn down a suggestion.">
        <button type="button" onClick={handleExport} className="btn-secondary"><Download className="h-4 w-4" /> Export CSV</button>
      </PageHeader>
      <Segmented label="Status" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, ...STATUSES.map((s) => ({ value: s, label: SUGGESTION_STATUS[s].label }))]} />
      {isPending && <Skeletons count={4} />}
      {isError && <ErrorState what="suggestions" onRetry={refetch} />}
      {suggestions && !suggestions.length && <EmptyState title="No suggestions here" />}

      <div className="space-y-3">
        {suggestions?.map((s) => {
          const author = authors?.[s.id];
          return (
            <article key={s.id} className="card p-4">
              <SuggestionBadges suggestion={s} />
              <h2 className="mt-2 break-words font-semibold"><Link to={`/suggestions/${s.id}`} className="hover:underline">{s.title}</Link></h2>
              {s.description && <p className="muted mt-1 line-clamp-3 break-words text-sm">{s.description}</p>}
              <p className="muted mt-1 text-sm">
                {[`${s.upvote_count} up, ${s.downvote_count} down`, `${s.comment_count} comment${s.comment_count === 1 ? '' : 's'}`,
                  author && `${author.name}${s.is_anonymous ? ' (hidden from students)' : ''}`, timeAgo(s.created_at)].filter(Boolean).join(' · ')}
              </p>
              {s.merged_into ? (
                <p className="mt-3 text-sm">Merged into <Link to={`/suggestions/${s.merged_into}`} className="link">another suggestion</Link>.</p>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-1">
                  <select aria-label="Status" className="input mr-2 w-auto" value={s.status} onChange={(e) => updateStatus.mutate({ id: s.id, status: e.target.value as SuggestionStatus })}>
                    {STATUSES.map((st) => <option key={st} value={st}>{SUGGESTION_STATUS[st].label}</option>)}
                  </select>
                  <button type="button" onClick={() => togglePin.mutate({ id: s.id, pinned: !s.is_pinned })} className="btn-icon" aria-label={s.is_pinned ? 'Unpin' : 'Pin to top'} title={s.is_pinned ? 'Unpin' : 'Pin to top'}>
                    {s.is_pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                  </button>
                  <button type="button" onClick={() => setMerging(s)} className="btn-icon" aria-label="Merge into another suggestion" title="Merge into another suggestion"><GitMerge className="h-4 w-4" /></button>
                  <button type="button" onClick={() => { if (confirm('Delete this suggestion, with its votes and comments?')) remove.mutate(s.id); }} className="btn-icon hover:!text-danger-600" aria-label="Delete" title="Delete"><Trash2 className="h-4 w-4" /></button>
                </div>
              )}
            </article>
          );
        })}
      </div>
      {merging && <MergeModal duplicate={merging} onClose={() => setMerging(null)} />}
    </div>
  );
}

function MergeModal({ duplicate, onClose }: { duplicate: Suggestion; onClose: () => void }) {
  const [search, setSearch] = useState('');
  const merge = useMergeSuggestion();
  const { data } = useSuggestions({ search: useDebounced(search) });
  const options = data?.pages[0]?.filter((s) => s.id !== duplicate.id).slice(0, 8);

  return (
    <Modal title="Merge duplicate" onClose={onClose}>
      <p className="muted text-sm">"{duplicate.title}" leaves the board and its votes move to the one you pick. This can't be undone.</p>
      <input type="search" autoFocus className="input mt-4" placeholder="Find the suggestion to keep" aria-label="Find the suggestion to keep" value={search} onChange={(e) => setSearch(e.target.value)} />
      <ul className="mt-2">
        {options?.map((s) => (
          <li key={s.id}>
            <button type="button" disabled={merge.isPending} onClick={() => merge.mutate({ duplicateId: duplicate.id, targetId: s.id }, { onSuccess: onClose })}
              className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 text-left text-sm hover:bg-ink-100 disabled:opacity-50 dark:hover:bg-ink-800">
              <span className="truncate font-medium">{s.title}</span><span className="muted shrink-0">{s.upvote_count} votes</span>
            </button>
          </li>
        ))}
        {options && !options.length && <li className="muted p-3 text-sm">No matching suggestion.</li>}
      </ul>
    </Modal>
  );
}
