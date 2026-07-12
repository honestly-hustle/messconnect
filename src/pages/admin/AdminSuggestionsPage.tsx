import { useState } from 'react';
import { Download, Pin, PinOff, Trash2, GitMerge } from 'lucide-react';
import {
  useAdminSuggestions, useUpdateSuggestionStatus, useTogglePinSuggestion,
  useDeleteSuggestion, useMergeSuggestion, exportToCsv,
} from '@/hooks/useAdmin';
import { SUGGESTION_STATUS_COLORS, type SuggestionStatus } from '@/types';

const STATUSES: (SuggestionStatus | 'all')[] = ['all', 'pending', 'under_review', 'accepted', 'rejected', 'implemented'];

const SENTIMENT_COLOR: Record<string, string> = {
  positive: 'bg-success-50 text-success-600 dark:bg-success-600/10',
  neutral: 'bg-slate-100 text-slate-500 dark:bg-slate-800',
  negative: 'bg-danger-50 text-danger-600 dark:bg-danger-600/10',
};

export default function AdminSuggestionsPage() {
  const [statusFilter, setStatusFilter] = useState<SuggestionStatus | 'all'>('all');
  const { data: suggestions, isLoading } = useAdminSuggestions(statusFilter);
  const updateStatus = useUpdateSuggestionStatus();
  const togglePin = useTogglePinSuggestion();
  const deleteSuggestion = useDeleteSuggestion();
  const mergeSuggestion = useMergeSuggestion();
  const [mergingId, setMergingId] = useState<string | null>(null);
  const [mergeTarget, setMergeTarget] = useState('');

  function handleExport() {
    exportToCsv(
      'suggestions.csv',
      (suggestions ?? []).map((s) => ({
        title: s.title, category: s.category, status: s.status,
        upvotes: s.upvote_count, downvotes: s.downvote_count,
        author: s.author?.name ?? '', created_at: s.created_at,
      }))
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold">Suggestions</h1>
          <p className="text-sm text-slate-500">Review, pin, merge duplicates, or update status.</p>
        </div>
        <button onClick={handleExport} className="btn-secondary"><Download className="h-4 w-4" /> Export CSV</button>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium ${statusFilter === s ? 'bg-white shadow-softer dark:bg-slate-700' : 'text-slate-500'}`}
          >
            {s === 'all' ? 'All' : s.replace('_', ' ')}
          </button>
        ))}
      </div>

      {isLoading && <div className="space-y-2">{[...Array(4)].map((_, i) => <div key={i} className="skeleton h-20 w-full" />)}</div>}

      <div className="space-y-3">
        {suggestions?.map((s) => (
          <div key={s.id} className="card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className={`badge ${SUGGESTION_STATUS_COLORS[s.status]}`}>{s.status.replace('_', ' ')}</span>
                  {s.is_pinned && <span className="badge bg-warning-50 text-warning-600">Pinned</span>}
                  {s.is_anonymous && <span className="badge bg-slate-100 text-slate-500 dark:bg-slate-800">Posted anonymously</span>}
                  {s.ai_sentiment && <span className={`badge ${SENTIMENT_COLOR[s.ai_sentiment]}`}>{s.ai_sentiment}</span>}
                  <span className="text-xs text-slate-400">by {s.author?.name}</span>
                </div>
                <h3 className="font-display font-semibold">{s.title}</h3>
                <p className="text-xs text-slate-400">{s.upvote_count} up · {s.downvote_count} down · {s.comment_count} comments</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="input w-auto py-1.5 text-xs"
                  value={s.status}
                  onChange={(e) => updateStatus.mutate({ id: s.id, status: e.target.value as SuggestionStatus })}
                >
                  {STATUSES.filter((x) => x !== 'all').map((st) => <option key={st} value={st}>{st.replace('_', ' ')}</option>)}
                </select>
                <button onClick={() => togglePin.mutate({ id: s.id, pinned: !s.is_pinned })} className="btn-secondary px-2 py-1.5" title="Pin/unpin">
                  {s.is_pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                </button>
                <button onClick={() => setMergingId(mergingId === s.id ? null : s.id)} className="btn-secondary px-2 py-1.5" title="Merge into another suggestion">
                  <GitMerge className="h-4 w-4" />
                </button>
                <button onClick={() => deleteSuggestion.mutate(s.id)} className="btn-secondary px-2 py-1.5 text-danger-600" title="Delete">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {mergingId === s.id && (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <input
                  className="input"
                  placeholder="Paste target suggestion ID to merge into…"
                  value={mergeTarget}
                  onChange={(e) => setMergeTarget(e.target.value)}
                />
                <button
                  className="btn-primary"
                  onClick={async () => {
                    if (!mergeTarget.trim()) return;
                    await mergeSuggestion.mutateAsync({ duplicateId: s.id, targetId: mergeTarget.trim() });
                    setMergingId(null);
                    setMergeTarget('');
                  }}
                >
                  Merge
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
