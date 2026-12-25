import { useState } from 'react';
import { Sparkles, Download, FileText, MessageCircle, Utensils, AlertTriangle } from 'lucide-react';
import { useWeeklyReports, useGenerateWeeklyReport } from '@/hooks/useAdmin';

const PERIODS = [
  { value: 7, label: 'Weekly (last 7 days)' },
  { value: 30, label: 'Monthly (last 30 days)' },
  { value: 90, label: 'Quarterly (last 90 days)' },
];

export default function AdminReportsPage() {
  const { data: reports, isLoading } = useWeeklyReports();
  const generateReport = useGenerateWeeklyReport();
  const [periodDays, setPeriodDays] = useState(7);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold">Reports</h1>
          <p className="text-sm text-ink-600 dark:text-ink-300">AI-generated digests of suggestions, issues, and comments over a chosen period.</p>
        </div>
        <div className="flex gap-2">
          <select className="input w-auto" value={periodDays} onChange={(e) => setPeriodDays(Number(e.target.value))}>
            {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
          <button onClick={() => generateReport.mutate(periodDays)} disabled={generateReport.isPending} className="btn-primary">
            <Sparkles className="h-4 w-4" /> {generateReport.isPending ? 'Generating…' : 'Generate report'}
          </button>
        </div>
      </div>

      <p className="muted text-xs">
        Requires the <code className="rounded bg-ink-100 px-1 py-0.5 dark:bg-ink-800">weekly-report</code> Edge Function to be deployed with an{' '}
        <code className="rounded bg-ink-100 px-1 py-0.5 dark:bg-ink-800">ANTHROPIC_API_KEY</code> secret set — see the README.
      </p>

      {isLoading && <div className="space-y-3">{[...Array(2)].map((_, i) => <div key={i} className="skeleton h-40 w-full" />)}</div>}

      {!isLoading && !reports?.length && (
        <div className="card p-10 text-center text-sm text-ink-600 dark:text-ink-300">No reports generated yet.</div>
      )}

      <div className="space-y-4">
        {reports?.map((r) => (
          <div key={r.id} className="card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-primary-600">{r.week_start} → {r.week_end}</p>
                <h3 className="font-display font-semibold">{r.summary.headline}</h3>
              </div>
              {r.pdf_url && (
                <a href={r.pdf_url} target="_blank" rel="noreferrer" className="btn-secondary">
                  <Download className="h-4 w-4" /> PDF
                </a>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <ReportColumn icon={MessageCircle} label="Top Topics" items={r.summary.topTopics} />
              <ReportColumn icon={Utensils} label="Most Requested" items={r.summary.topRequestedFoods} />
              <ReportColumn icon={AlertTriangle} label="Common Complaints" items={r.summary.commonComplaints} />
            </div>

            <div className="mt-4 flex items-center gap-4 border-t border-ink-100 pt-3 text-xs text-ink-600 dark:text-ink-300 dark:border-ink-800">
              <FileText className="h-3.5 w-3.5" />
              <span>Sentiment: <span className="text-success-600">{r.summary.sentimentBreakdown.positive} positive</span> · <span className="text-ink-600 dark:text-ink-300">{r.summary.sentimentBreakdown.neutral} neutral</span> · <span className="text-danger-600">{r.summary.sentimentBreakdown.negative} negative</span></span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ReportColumn({ icon: Icon, label, items }: { icon: typeof MessageCircle; label: string; items: string[] }) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink-600 dark:text-ink-300"><Icon className="h-3.5 w-3.5" /> {label}</p>
      {items.length ? (
        <ul className="space-y-1 text-sm">
          {items.map((item, i) => <li key={i} className="text-ink-600 dark:text-ink-300">• {item}</li>)}
        </ul>
      ) : (
        <p className="muted text-xs">None this week.</p>
      )}
    </div>
  );
}
