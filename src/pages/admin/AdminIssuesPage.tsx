import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { exportToCsv, useAdminIssues, usePostAuthors, useUpdateIssueSeverity, useUpdateIssueStatus } from '@/hooks/useAdmin';
import { ISSUE_STATUS, ISSUE_STEPS, SEVERITY } from '@/lib/labels';
import { timeAgo } from '@/lib/format';
import { EmptyState, ErrorState, PageHeader, Segmented, Skeletons } from '@/components/ui/Page';
import type { Issue, IssueSeverity, IssueStatus } from '@/types';

const STATUSES: IssueStatus[] = [...ISSUE_STEPS, 'rejected'];

export default function AdminIssuesPage() {
  const [filter, setFilter] = useState<IssueStatus | 'all'>('all');
  const { data: issues, isPending, isError, refetch } = useAdminIssues(filter);
  const { data: authors } = usePostAuthors(issues?.map((i) => i.id) ?? []);

  function handleExport() {
    exportToCsv('issues.csv', (issues ?? []).map((i) => ({
      title: i.title, description: i.description ?? '', category: i.category, severity: i.severity, status: i.status,
      venue: i.venue?.name ?? '', vendor: i.vendor?.name ?? '', reported_by: authors?.[i.id]?.name ?? '', created_at: i.created_at,
    })));
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Issues" hint="The student who reported it is notified each time you change the status.">
        <button type="button" onClick={handleExport} className="btn-secondary"><Download className="h-4 w-4" /> Export CSV</button>
      </PageHeader>
      <Segmented label="Status" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, ...STATUSES.map((s) => ({ value: s, label: ISSUE_STATUS[s].label }))]} />
      {isPending && <Skeletons count={4} />}
      {isError && <ErrorState what="issues" onRetry={refetch} />}
      {issues && !issues.length && <EmptyState title="No issues here" />}
      <div className="space-y-3">
        {issues?.map((issue) => <IssueRow key={issue.id} issue={issue} author={authors?.[issue.id]} />)}
      </div>
    </div>
  );
}

function IssueRow({ issue, author }: { issue: Issue; author?: { name: string; roll_number: string | null } }) {
  const updateStatus = useUpdateIssueStatus();
  const updateSeverity = useUpdateIssueSeverity();
  const [status, setStatus] = useState(issue.status);
  const [note, setNote] = useState('');
  const changed = status !== issue.status || !!note.trim();

  return (
    <article className="card p-4">
      <div className="flex gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-1.5">
            <span className={`badge ${ISSUE_STATUS[issue.status].color}`}>{ISSUE_STATUS[issue.status].label}</span>
            <span className={`badge ${SEVERITY[issue.severity].color}`}>{SEVERITY[issue.severity].label}</span>
          </div>
          <h2 className="mt-2 break-words font-semibold"><Link to={`/issues/${issue.id}`} className="hover:underline">{issue.title}</Link></h2>
          {issue.description && <p className="muted mt-1 break-words text-sm">{issue.description}</p>}
          <p className="muted mt-1 text-sm">
            {[issue.category, issue.venue?.name, issue.vendor?.name, author && [author.name, author.roll_number].filter(Boolean).join(' '), timeAgo(issue.created_at)].filter(Boolean).join(' · ')}
          </p>
        </div>
        {issue.photo_url && <a href={issue.photo_url} target="_blank" rel="noreferrer" className="shrink-0"><img src={issue.photo_url} alt="Attached photo" loading="lazy" className="h-20 w-20 rounded-xl object-cover" /></a>}
      </div>

      <form
        className="mt-4 flex flex-wrap gap-2"
        onSubmit={(e) => { e.preventDefault(); updateStatus.mutate({ id: issue.id, status, note }, { onSuccess: () => setNote('') }); }}
      >
        <select aria-label="Severity" className="input w-auto" value={issue.severity} onChange={(e) => updateSeverity.mutate({ id: issue.id, severity: e.target.value as IssueSeverity })}>
          {(Object.keys(SEVERITY) as IssueSeverity[]).map((s) => <option key={s} value={s}>{SEVERITY[s].label}</option>)}
        </select>
        <select aria-label="Status" className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value as IssueStatus)}>
          {STATUSES.map((s) => <option key={s} value={s}>{ISSUE_STATUS[s].label}</option>)}
        </select>
        <input aria-label="Note for students" className="input min-w-48 flex-1 basis-48" maxLength={300} placeholder="Note students will see (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        <button type="submit" disabled={!changed || updateStatus.isPending} className="btn-primary">Update</button>
      </form>
    </article>
  );
}
