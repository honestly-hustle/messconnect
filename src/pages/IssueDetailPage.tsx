import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { useDeleteIssue, useIssue, useIssueTimeline } from '@/hooks/useIssues';
import { useIsMyPost } from '@/hooks/useActivity';
import { mealLabel } from '@/hooks/useMeals';
import { ISSUE_STATUS } from '@/lib/labels';
import { formatDate } from '@/lib/format';
import IssueTimeline from '@/components/ui/IssueTimeline';
import CommentThread from '@/components/ui/CommentThread';
import { EmptyState, ErrorState, Skeletons } from '@/components/ui/Page';

export default function IssueDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: issue, isPending, isError, error, refetch } = useIssue(id);
  const { data: timeline } = useIssueTimeline(id);
  const { data: isMine } = useIsMyPost(id);
  const remove = useDeleteIssue();

  if (isPending) return <Skeletons count={2} className="h-44" />;
  if (isError && (error as { code?: string }).code !== '22P02') return <ErrorState what="this issue" onRetry={refetch} />;
  if (!issue) return <EmptyState title="Issue not found" hint="It may have been deleted."><Link to="/issues" className="link">Back to issues</Link></EmptyState>;

  function handleDelete() {
    if (confirm("Delete this report? This can't be undone.")) remove.mutate(issue!.id, { onSuccess: () => navigate('/issues', { replace: true }) });
  }

  return (
    <div>
      <Link to="/issues" className="muted inline-flex items-center gap-1.5 text-sm font-medium hover:text-ink-900 dark:hover:text-ink-100"><ArrowLeft className="h-4 w-4" /> Issues</Link>
      <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
        <article className="min-w-0">
          <span className={`badge ${ISSUE_STATUS[issue.status].color}`}>{ISSUE_STATUS[issue.status].label}</span>
          <div className="mt-2 flex items-start justify-between gap-3">
            <h1 className="min-w-0 break-words text-2xl font-bold leading-tight md:text-3xl">{issue.title}</h1>
            {isMine && issue.status === 'reported' && (
              <button type="button" onClick={handleDelete} disabled={remove.isPending} className="btn-icon hover:!text-danger-600" aria-label="Delete report"><Trash2 className="h-4 w-4" /></button>
            )}
          </div>
          <p className="muted mt-2 text-sm">
            {[issue.category, issue.meal && mealLabel(issue.meal), issue.venue?.name, issue.vendor?.name, issue.location, `reported ${formatDate(issue.created_at)}`].filter(Boolean).join(' · ')}
          </p>
          {issue.description && <p className="mt-4 max-w-prose whitespace-pre-line break-words text-ink-700 dark:text-ink-300">{issue.description}</p>}
          {issue.photo_url && (
            <a href={issue.photo_url} target="_blank" rel="noreferrer" className="mt-4 block rounded-2xl">
              <img src={issue.photo_url} alt="Photo attached to the report" className="max-h-96 w-full rounded-2xl object-cover" />
            </a>
          )}
        </article>

        <section className="card h-fit p-5 lg:row-span-2">
          <h2 className="mb-4 text-lg font-bold">Progress</h2>
          <IssueTimeline currentStatus={issue.status} entries={timeline ?? []} />
        </section>

        <CommentThread issueId={issue.id} />
      </div>
    </div>
  );
}
