import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Download } from 'lucide-react';
import { exportToCsv, useVenueDailyCounts, type VenueMetric } from '@/hooks/useAdmin';
import { AXIS, GRID, SERIES, TOOLTIP } from '@/lib/chartTheme';
import { formatDay } from '@/lib/format';
import { ErrorState, PageHeader, Segmented, Skeletons } from '@/components/ui/Page';

const METRICS: { value: VenueMetric; label: string }[] = [
  { value: 'issues', label: 'Issues' },
  { value: 'suggestions', label: 'Suggestions' },
  { value: 'ratings', label: 'Meals rated' },
];
const RANGES = ['7', '30', '90'].map((value) => ({ value, label: `${value} days` }));

export default function AdminVenuesPage() {
  const [metric, setMetric] = useState<VenueMetric>('issues');
  const [days, setDays] = useState('30');
  const { data, isPending, isError, refetch } = useVenueDailyCounts(metric, Number(days));
  const totals = data?.venueNames.map((name) => ({ name, total: data.data.reduce((sum, day) => sum + Number(day[name]), 0) }));

  return (
    <div className="space-y-6">
      <PageHeader title="Venue activity">
        <button type="button" onClick={() => exportToCsv(`venue-${metric}-${days}-days.csv`, data?.data ?? [])} className="btn-secondary"><Download className="h-4 w-4" /> Export CSV</button>
      </PageHeader>
      <div className="flex flex-wrap gap-3">
        <Segmented label="Count" value={metric} options={METRICS} onChange={setMetric} />
        <Segmented label="Period" value={days} options={RANGES} onChange={setDays} />
      </div>
      {isPending && <Skeletons count={1} className="h-80" />}
      {isError && <ErrorState what="venue activity" onRetry={refetch} />}
      {totals && !totals.length && <p className="muted text-sm">Nothing in this period.</p>}
      {data && !!totals?.length && (
        <section className="card p-5">
          <dl className="mb-6 flex flex-wrap gap-x-10 gap-y-4">
            {totals.map((t) => (
              <div key={t.name} className="flex flex-col-reverse"><dt className="muted text-sm">{t.name}</dt><dd className="font-display text-3xl font-bold tabular-nums">{t.total}</dd></div>
            ))}
          </dl>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.data} margin={{ left: -24, right: 8 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="date" tick={AXIS} tickFormatter={formatDay} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
              <Tooltip {...TOOLTIP} labelFormatter={(l) => formatDay(String(l))} />
              <Legend wrapperStyle={{ fontSize: 13 }} />
              {data.venueNames.map((name, i) => <Bar key={name} dataKey={name} stackId="venue" maxBarSize={48} fill={SERIES[i % SERIES.length]} isAnimationActive={false} />)}
            </BarChart>
          </ResponsiveContainer>
        </section>
      )}
    </div>
  );
}
