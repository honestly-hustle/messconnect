import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { useDeleteSuggestion, useSuggestion } from '@/hooks/useSuggestions';
import { useIsMyPost } from '@/hooks/useActivity';
import { formatDate } from '@/lib/format';
import CommentThread from '@/components/ui/CommentThread';
import SuggestionActions from '@/components/suggestions/SuggestionActions';
import { SuggestionBadges } from '@/components/suggestions/SuggestionCard';
import VoteControl from '@/components/suggestions/VoteControl';
import { EmptyState, ErrorState, Skeletons } from '@/components/ui/Page';

export default function SuggestionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: s, isPending, isError, error, refetch } = useSuggestion(id);
  const { data: isMine } = useIsMyPost(id);
  const remove = useDeleteSuggestion();

  if (isPending) return <Skeletons count={2} className="h-44" />;
  if (isError && (error as { code?: string }).code !== '22P02') return <ErrorState what="this suggestion" onRetry={refetch} />;
  if (!s) return <EmptyState title="Suggestion not found" hint="It may have been deleted."><Link to="/suggestions" className="link">Back to suggestions</Link></EmptyState>;
  if (s.merged_into) return <Navigate to={`/suggestions/${s.merged_into}`} replace />;

  function handleDelete() {
    if (confirm("Delete this suggestion? This can't be undone.")) remove.mutate(s!.id, { onSuccess: () => navigate('/suggestions', { replace: true }) });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Link to="/suggestions" className="muted inline-flex items-center gap-1.5 text-sm font-medium hover:text-ink-900 dark:hover:text-ink-100"><ArrowLeft className="h-4 w-4" /> Suggestions</Link>
      <article className="!mt-4 flex gap-3 md:gap-5">
        <VoteControl suggestion={s} />
        <div className="min-w-0 flex-1">
          <SuggestionBadges suggestion={s} />
          <h1 className="mt-2 break-words text-2xl font-bold leading-tight md:text-3xl">{s.title}</h1>
          {s.description && <p className="mt-3 max-w-prose whitespace-pre-line break-words text-ink-700 dark:text-ink-300">{s.description}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-x-2">
            <p className="muted mr-auto text-sm">{s.is_anonymous ? 'Anonymous' : s.author?.name ?? 'A student'}, {formatDate(s.created_at)}</p>
            <SuggestionActions suggestion={s} />
            {isMine && s.status === 'pending' && (
              <button type="button" onClick={handleDelete} disabled={remove.isPending} className="btn-icon hover:!text-danger-600" aria-label="Delete suggestion"><Trash2 className="h-4 w-4" /></button>
            )}
          </div>
        </div>
      </article>
      <CommentThread suggestionId={s.id} />
    </div>
  );
}
