import { useParams, useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { useIssue, useDeleteIssue } from '@/hooks/useIssues';
import { useAuth } from '@/contexts/AuthContext';
import IssueTimeline from '@/components/ui/IssueTimeline';
import CommentThread from '@/components/ui/CommentThread';

export default function IssueDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { data: issue, isLoading } = useIssue(id);
  const deleteIssue = useDeleteIssue();

  if (isLoading) return <div className="skeleton h-40 w-full" />;
  if (!issue) return <p className="text-sm text-slate-500">Issue not found.</p>;

  const canDelete = profile?.id === issue.reported_by && issue.status === 'reported';

  async function handleDelete() {
    if (!confirm('Delete this issue report? This can\'t be undone.')) return;
    await deleteIssue.mutateAsync(issue!.id);
    navigate('/issues');
  }

  return (
    <div className="grid gap-6 md:grid-cols-3">
      <div className="space-y-4 md:col-span-2">
        <div className="card p-6">
          <div className="flex items-start justify-between gap-2">
            <h1 className="font-display text-xl font-bold">{issue.title}</h1>
            {canDelete && (
              <button
                onClick={handleDelete}
                className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-danger-600 hover:bg-danger-50 dark:hover:bg-danger-600/10"
                title="Delete issue"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            )}
          </div>
          {issue.description && <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{issue.description}</p>}
          {issue.photo_url && <img src={issue.photo_url} alt="" className="mt-3 max-h-72 w-full rounded-xl object-cover" />}
          <p className="mt-3 text-xs text-slate-400">
            Reported {new Date(issue.created_at).toLocaleDateString()} {issue.location && `· ${issue.location}`}
          </p>
        </div>
        <div className="card p-6">
          <CommentThread issueId={issue.id} />
        </div>
      </div>

      <div className="card h-fit p-6">
        <h3 className="mb-4 font-display font-semibold">Progress</h3>
        <IssueTimeline currentStatus={issue.status} />
      </div>
    </div>
  );
}
