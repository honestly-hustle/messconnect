import { Link } from 'react-router-dom';
import { Lightbulb, AlertTriangle } from 'lucide-react';
import { useMyActivity } from '@/hooks/useActivity';
import { SUGGESTION_STATUS_COLORS, type SuggestionStatus } from '@/types';

const ISSUE_STATUS_COLOR: Record<string, string> = {
  reported: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  verified: 'bg-warning-50 text-warning-600 dark:bg-warning-600/10',
  committee_reviewing: 'bg-warning-50 text-warning-600 dark:bg-warning-600/10',
  vendor_contacted: 'bg-primary-50 text-primary-700 dark:bg-primary-600/10 dark:text-primary-400',
  fix_in_progress: 'bg-primary-50 text-primary-700 dark:bg-primary-600/10 dark:text-primary-400',
  completed: 'bg-success-50 text-success-600 dark:bg-success-600/10',
  rejected: 'bg-danger-50 text-danger-600 dark:bg-danger-600/10',
};

function statusColor(kind: 'suggestion' | 'issue', status: string) {
  if (kind === 'suggestion') return SUGGESTION_STATUS_COLORS[status as SuggestionStatus] ?? '';
  return ISSUE_STATUS_COLOR[status] ?? '';
}

export default function MyActivityFeed() {
  const { data: activity, isLoading } = useMyActivity();

  return (
    <div className="card p-5">
      <h3 className="mb-3 font-display font-semibold">My Activity</h3>

      {isLoading && <div className="space-y-2">{[...Array(3)].map((_, i) => <div key={i} className="skeleton h-10 w-full" />)}</div>}

      {!isLoading && !activity?.length && (
        <p className="text-sm text-slate-500">Nothing yet — post a suggestion or report an issue to see its status here.</p>
      )}

      <div className="space-y-2">
        {activity?.map((item) => (
          <Link
            key={`${item.kind}-${item.id}`}
            to={item.kind === 'suggestion' ? `/suggestions/${item.id}` : `/issues/${item.id}`}
            className="flex items-center gap-3 rounded-lg p-2 text-sm transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800">
              {item.kind === 'suggestion' ? <Lightbulb className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
            </span>
            <span className="min-w-0 flex-1 truncate">{item.title}</span>
            <span className={`badge shrink-0 ${statusColor(item.kind, item.status)}`}>{item.status.replace(/_/g, ' ')}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
