import { Link } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useAdminOverview, useMealFeedback } from '@/hooks/useAdmin';
import { mealLabel } from '@/hooks/useMeals';
import { AXIS, GRID, LINE, TOOLTIP } from '@/lib/chartTheme';
import { formatDay, timeAgo } from '@/lib/format';
import { ErrorState, PageHeader, Skeletons } from '@/components/ui/Page';
import { Stars } from '@/components/ui/Stars';

export default function AdminOverviewPage() {
  const { data, isPending, isError, refetch } = useAdminOverview();
  const { data: feedback } = useMealFeedback();

  if (isPending) return <Skeletons className="h-40" />;
  if (isError) return <ErrorState what="the overview" onRetry={refetch} />;

  // With few dishes the two lists would repeat each other, so split them down the middle.
  const half = Math.min(5, Math.ceil(data.dishes.length / 2));
  const best = data.dishes.slice(0, half);
  const worst = data.dishes.slice(half).slice(-5).reverse();

  return (
    <div className="space-y-8">
      <PageHeader title="Overview" />

      <dl className="card grid grid-cols-2 gap-y-6 p-5 md:grid-cols-5">
        <Stat label="Average rating, 30 days" value={data.avgRating == null ? '–' : Number(data.avgRating).toFixed(1)} />
        <Stat label="Open issues" value={data.openIssues} to="/admin/issues" />
        <Stat label="Resolved issues" value={data.resolvedIssues} />
        <Stat label="Suggestions to review" value={data.pendingSuggestions} to="/admin/suggestions" />
        <Stat label="Students" value={data.totalStudents} to="/admin/users" />
      </dl>

      <section className="card p-5">
        <h2 className="mb-4 text-lg font-bold">Average rating, last 14 days</h2>
        {data.trend.length ? (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={data.trend} margin={{ left: -24, right: 8, top: 4 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="date" tick={AXIS} tickFormatter={formatDay} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={AXIS} tickLine={false} axisLine={false} />
              <Tooltip {...TOOLTIP} labelFormatter={(l) => formatDay(String(l))} formatter={(v, _n, p) => [`${v} from ${p.payload.count} ratings`, 'Average']} />
              <Line type="monotone" dataKey="avgRating" stroke={LINE} strokeWidth={2.5} dot={{ r: 3, fill: LINE }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        ) : <p className="muted text-sm">No ratings yet. They show up here as students rate meals.</p>}
      </section>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <DishList title="Best rated dishes" dishes={best} />
        <DishList title="Lowest rated dishes" dishes={worst} />
      </div>

      <section>
        <h2 className="mb-3 text-lg font-bold">Latest meal comments</h2>
        {feedback?.length ? (
          <ul className="card divide-y divide-ink-100 dark:divide-ink-800">
            {feedback.map((f) => (
              <li key={f.id} className="p-4 text-sm">
                <p className="break-words">{f.comment}</p>
                <p className="muted mt-1 flex flex-wrap items-center gap-x-2">
                  <Stars value={f.rating} className="h-3.5 w-3.5" />
                  {[f.menu_days && `${mealLabel(f.menu_days.meal)}, ${formatDay(f.menu_days.menu_date)}`, f.menu_days?.venue?.name, timeAgo(f.created_at)].filter(Boolean).join(' · ')}
                </p>
              </li>
            ))}
          </ul>
        ) : <p className="muted text-sm">No comments yet.</p>}
      </section>
    </div>
  );
}

function DishList({ title, dishes }: { title: string; dishes: { name: string; avgRating: number; count: number }[] }) {
  return (
    <section>
      <h2 className="mb-1 text-lg font-bold">{title}</h2>
      <p className="muted mb-3 text-sm">Meal ratings over 30 days, by dish served</p>
      {dishes.length ? (
        <ul className="space-y-3">
          {dishes.map((d) => (
            <li key={d.name}>
              <div className="flex justify-between gap-3 text-sm">
                <span className="truncate font-medium">{d.name}</span>
                <span className="muted shrink-0 tabular-nums"><strong className="text-ink-900 dark:text-ink-100">{Number(d.avgRating).toFixed(1)}</strong> ({d.count})</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-ink-200 dark:bg-ink-800"><div className="h-full rounded-full bg-warning-400" style={{ width: `${(d.avgRating / 5) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      ) : <p className="muted text-sm">Not enough ratings yet.</p>}
    </section>
  );
}

function Stat({ label, value, to }: { label: string; value: string | number; to?: string }) {
  return (
    <div className="flex flex-col-reverse justify-end pr-3">
      <dt className="muted text-sm">{to ? <Link to={to} className="underline-offset-4 hover:underline">{label}</Link> : label}</dt>
      <dd className="font-display text-3xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}
