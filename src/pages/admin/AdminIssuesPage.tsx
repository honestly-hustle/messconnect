import { useState } from 'react';
import { Download } from 'lucide-react';
import { useAdminIssues, useUpdateIssueStatus, useUpdateIssueSeverity, exportToCsv } from '@/hooks/useAdmin';
import { ISSUE_STATUS_STEPS, type IssueSeverity, type IssueStatus } from '@/types';

const STATUSES: (IssueStatus | 'all')[] = ['all', ...ISSUE_STATUS_STEPS.map((s) => s.key), 'rejected'];
const SEVERITIES: IssueSeverity[] = ['low', 'medium', 'high', 'critical'];

const SEVERITY_COLOR: Record<string, string> = {
  low: 'bg-slate-100 text-slate-500 dark:bg-slate-800',
  medium: 'bg-warning-50 text-warning-600 dark:bg-warning-600/10',
  high: 'bg-danger-50 text-danger-600 dark:bg-danger-600/10',
  critical: 'bg-danger-600 text-white',
};

export default function AdminIssuesPage() {
  const [statusFilter, setStatusFilter] = useState<IssueStatus | 'all'>('all');
  const { data: issues, isLoading } = useAdminIssues(statusFilter);
  const updateStatus = useUpdateIssueStatus();
  const updateSeverity = useUpdateIssueSeverity();
  const [noteDraft, setNoteDraft] = useState<Record<string, string>>({});

  function handleExport() {
    exportToCsv(
      'issues.csv',
      (issues ?? []).map((i) => ({
        title: i.title, category: i.category, severity: i.severity, status: i.status,
        location: i.location ?? '', is_anonymous: i.is_anonymous, created_at: i.created_at,
      }))
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold">Issues</h1>
          <p className="text-sm text-slate-500">Move issues through the resolution pipeline.</p>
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
            {s === 'all' ? 'All' : s.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {isLoading && <div className="space-y-2">{[...Array(4)].map((_, i) => <div key={i} className="skeleton h-24 w-full" />)}</div>}

      <div className="space-y-3">
        {issues?.map((issue) => (
          <div key={issue.id} className="card p-4">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className={`badge ${SEVERITY_COLOR[issue.severity]}`}>{issue.severity}</span>
              <span className="badge bg-slate-100 text-slate-500 dark:bg-slate-800">{issue.category}</span>
              {issue.vendor && <span className="badge bg-slate-100 text-slate-500 dark:bg-slate-800">{issue.vendor.name}</span>}
              {issue.venue && <span className="badge bg-slate-100 text-slate-500 dark:bg-slate-800">{issue.venue.name}</span>}
            </div>
            <h3 className="font-display font-semibold">{issue.title}</h3>
            {issue.description && <p className="mt-1 text-sm text-slate-500">{issue.description}</p>}
            {issue.photo_url && <img src={issue.photo_url} className="mt-2 max-h-40 rounded-lg object-cover" />}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <select
                className="input w-auto py-1.5 text-xs"
                value={issue.severity}
                onChange={(e) => updateSeverity.mutate({ id: issue.id, severity: e.target.value as IssueSeverity })}
                title="Severity (set by committee, not the reporting student)"
              >
                {SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select
                className="input w-auto py-1.5 text-xs"
                value={issue.status}
                onChange={(e) => updateStatus.mutate({ id: issue.id, status: e.target.value as IssueStatus, note: noteDraft[issue.id] })}
              >
                {STATUSES.filter((s) => s !== 'all').map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
              </select>
              <input
                className="input flex-1 py-1.5 text-xs"
                placeholder="Optional note for this status change (e.g. vendor ETA)"
                value={noteDraft[issue.id] ?? ''}
                onChange={(e) => setNoteDraft({ ...noteDraft, [issue.id]: e.target.value })}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
