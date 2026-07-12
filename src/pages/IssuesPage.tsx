import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, MapPin, Plus, Loader2 } from 'lucide-react';
import { useIssues } from '@/hooks/useIssues';
import { useInfiniteScrollSentinel } from '@/hooks/useInfiniteScrollSentinel';
import ReportIssueModal from '@/components/issues/ReportIssueModal';

const SEVERITY_COLOR: Record<string, string> = {
  low: 'bg-slate-100 text-slate-500 dark:bg-slate-800',
  medium: 'bg-warning-50 text-warning-600 dark:bg-warning-600/10',
  high: 'bg-danger-50 text-danger-600 dark:bg-danger-600/10',
  critical: 'bg-danger-600 text-white',
};

export default function IssuesPage() {
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useIssues();
  const issues = data?.pages.flat();
  const sentinelRef = useInfiniteScrollSentinel(() => fetchNextPage(), !!hasNextPage && !isFetchingNextPage);
  const [showReport, setShowReport] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">Issues</h1>
          <p className="text-sm text-slate-500">Report problems and track their fix live.</p>
        </div>
        <button onClick={() => setShowReport(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Report
        </button>
      </div>

      {isLoading && <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="skeleton h-24 w-full" />)}</div>}

      {!isLoading && !issues?.length && (
        <div className="card p-10 text-center text-sm text-slate-500">No issues reported. Everything's running smoothly!</div>
      )}

      <div className="space-y-3">
        {issues?.map((issue) => (
          <Link key={issue.id} to={`/issues/${issue.id}`} className="card block p-4 transition hover:shadow-glow">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className={`badge ${SEVERITY_COLOR[issue.severity]}`}><AlertTriangle className="h-3 w-3" /> {issue.severity}</span>
              <span className="badge bg-slate-100 text-slate-500 dark:bg-slate-800">{issue.category}</span>
              {issue.vendor && <span className="badge bg-slate-100 text-slate-500 dark:bg-slate-800">{issue.vendor.name}</span>}
              {issue.venue && <span className="badge bg-slate-100 text-slate-500 dark:bg-slate-800">{issue.venue.name}</span>}
              <span className="badge bg-primary-50 text-primary-700 dark:bg-primary-600/10 dark:text-primary-400">{issue.status.replace(/_/g, ' ')}</span>
            </div>
            <h3 className="font-display font-semibold">{issue.title}</h3>
            {issue.location && (
              <p className="mt-1 flex items-center gap-1 text-xs text-slate-400"><MapPin className="h-3 w-3" /> {issue.location}</p>
            )}
          </Link>
        ))}
      </div>

      {hasNextPage && (
        <div ref={sentinelRef} className="flex justify-center py-4">
          {isFetchingNextPage && <Loader2 className="h-5 w-5 animate-spin text-primary-600" />}
        </div>
      )}

      {showReport && <ReportIssueModal onClose={() => setShowReport(false)} />}
    </div>
  );
}
