import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Download } from 'lucide-react';
import { useVenueDailyCounts, exportToCsv, type VenueMetric } from '@/hooks/useAdmin';

const METRICS: { value: VenueMetric; label: string }[] = [
  { value: 'issues', label: 'Issues Reported' },
  { value: 'suggestions', label: 'Suggestions Submitted' },
  { value: 'ratings', label: 'Meals Rated' },
];

const RANGES = [
  { value: 7, label: 'Last 7 days' },
  { value: 30, label: 'Last 30 days' },
  { value: 90, label: 'Last 90 days (~3 months)' },
];

const BAR_COLORS = ['#2563EB', '#22C55E', '#F59E0B', '#EF4444', '#8B5CF6'];

export default function AdminVenuesPage() {
  const [metric, setMetric] = useState<VenueMetric>('issues');
  const [days, setDays] = useState(30);
  const { data, isLoading } = useVenueDailyCounts(metric, days);

  function handleExport() {
    if (!data?.data.length) return;
    exportToCsv(`venue-${metric}-last-${days}-days.csv`, data.data as unknown as Record<string, unknown>[]);
  }

  const totalsByVenue = (data?.venueNames ?? []).map((name) => ({
    name,
    total: (data?.data ?? []).reduce((sum, day) => sum + (Number(day[name]) || 0), 0),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold">Venue Activity</h1>
          <p className="text-sm text-slate-500">Daily counts broken down by venue — use this as a quick filterable report.</p>
        </div>
        <button onClick={handleExport} className="btn-secondary"><Download className="h-4 w-4" /> Export CSV</button>
      </div>

      <div className="flex flex-wrap gap-3">
        <select className="input w-auto" value={metric} onChange={(e) => setMetric(e.target.value as VenueMetric)}>
          {METRICS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
        <select className="input w-auto" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {totalsByVenue.map((v) => (
          <div key={v.name} className="card p-4">
            <p className="text-2xl font-bold">{v.total}</p>
            <p className="text-xs text-slate-500">{v.name}</p>
          </div>
        ))}
        {!totalsByVenue.length && !isLoading && (
          <p className="col-span-full text-sm text-slate-400">No data for this metric/range yet.</p>
        )}
      </div>

      <div className="card p-5">
        <h2 className="mb-4 font-display font-semibold">Daily breakdown</h2>
        {isLoading && <div className="skeleton h-64 w-full" />}
        {!isLoading && !!data?.data.length && (
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={data.data}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-slate-100 dark:stroke-slate-800" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              {data.venueNames.map((name, i) => (
                <Bar key={name} dataKey={name} stackId="venue" fill={BAR_COLORS[i % BAR_COLORS.length]} radius={i === data.venueNames.length - 1 ? [4, 4, 0, 0] : undefined} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        )}
        {!isLoading && !data?.data.length && <p className="text-sm text-slate-400">Nothing to show for this range yet.</p>}
      </div>
    </div>
  );
}
