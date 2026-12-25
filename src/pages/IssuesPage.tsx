import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Plus } from 'lucide-react';
import { useIssues, type IssueFilter } from '@/hooks/useIssues';
import { useInfiniteScrollSentinel } from '@/hooks/useInfiniteScrollSentinel';
import { ISSUE_STATUS, SEVERITY } from '@/lib/labels';
import { timeAgo } from '@/lib/format';
import ReportIssueModal from '@/components/issues/ReportIssueModal';
import { EmptyState, ErrorState, PageHeader, Segmented, Skeletons } from '@/components/ui/Page';

const FILTERS: { value: IssueFilter; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'all', label: 'All' },
];

export default function IssuesPage() {
  const [filter, setFilter] = useState<IssueFilter>('open');
  const query = useIssues(filter);
  const issues = query.data?.pages.flat();
  const sentinelRef = useInfiniteScrollSentinel(query.fetchNextPage, query.hasNextPage && !query.isFetchingNextPage);
  const [showReport, setShowReport] = useState(false);

  return (
    <div className="space-y-5">
      <PageHeader title="Issues" hint="Report what's wrong and follow it until it's fixed.">
        <button type="button" onClick={() => setShowReport(true)} className="btn-primary"><Plus className="h-4 w-4" /> Report an issue</button>
      </PageHeader>
      <div className="flex"><Segmented label="Show" value={filter} options={FILTERS} onChange={setFilter} /></div>

      {query.isPending && <Skeletons count={4} className="h-24" />}
      {query.isError && <ErrorState what="issues" onRetry={query.refetch} />}
      {issues && !issues.length && <EmptyState title={filter === 'open' ? 'No open issues' : 'Nothing here yet'} hint={filter === 'open' ? 'If something is wrong in the mess, report it here.' : undefined} />}

      {!!issues?.length && (
        <ul className="card divide-y divide-ink-100 dark:divide-ink-800">
          {issues.map((issue) => (
            <li key={issue.id}>
              <Link to={`/issues/${issue.id}`} className="flex items-center gap-4 rounded-2xl p-4 hover:bg-ink-50 dark:hover:bg-ink-800/50">
                <div className="min-w-0 flex-1">
                  <h2 className="break-words font-semibold leading-snug">{issue.title}</h2>
                  <p className="muted mt-1 text-sm">{[issue.category, issue.venue?.name, issue.vendor?.name, timeAgo(issue.created_at)].filter(Boolean).join(' · ')}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className={`badge ${ISSUE_STATUS[issue.status].color}`}>{ISSUE_STATUS[issue.status].label}</span>
                    {(issue.severity === 'high' || issue.severity === 'critical') && <span className={`badge ${SEVERITY[issue.severity].color}`}>{SEVERITY[issue.severity].label} priority</span>}
                  </div>
                </div>
                {issue.photo_url && <img src={issue.photo_url} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" />}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {query.hasNextPage && (
        <div ref={sentinelRef} className="flex h-12 items-center justify-center">
          {query.isFetchingNextPage && <Loader2 className="h-5 w-5 animate-spin text-primary-600 dark:text-primary-300" />}
        </div>
      )}
      {showReport && <ReportIssueModal onClose={() => setShowReport(false)} />}
    </div>
  );
}
