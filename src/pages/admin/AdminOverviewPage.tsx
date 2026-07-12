import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, CartesianGrid } from 'recharts';
import { Star, AlertTriangle, CheckCircle2, Users, Lightbulb } from 'lucide-react';
import { useAdminOverview, useRatingTrend, useTopAndBottomDishes } from '@/hooks/useAdmin';

export default function AdminOverviewPage() {
  const { data: overview, isLoading } = useAdminOverview();
  const { data: trend } = useRatingTrend();
  const { data: dishes } = useTopAndBottomDishes();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Admin Overview</h1>
        <p className="text-sm text-slate-500">A pulse check on ratings, issues, and engagement.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard icon={Star} label="Avg Rating" value={isLoading ? '—' : overview?.avgRating} accent="warning" />
        <StatCard icon={AlertTriangle} label="Open Issues" value={isLoading ? '—' : overview?.openIssues} accent="danger" />
        <StatCard icon={CheckCircle2} label="Resolved Issues" value={isLoading ? '—' : overview?.resolvedIssues} accent="success" />
        <StatCard icon={Lightbulb} label="Pending Suggestions" value={isLoading ? '—' : overview?.pendingSuggestions} accent="primary" />
        <StatCard icon={Users} label="Students" value={isLoading ? '—' : overview?.totalStudents} accent="primary" />
      </div>

      <div className="card p-5">
        <h2 className="mb-4 font-display font-semibold">Average Rating — Last 14 Days</h2>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={trend ?? []}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-slate-100 dark:stroke-slate-800" />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
            <YAxis domain={[0, 5]} tick={{ fontSize: 11 }} />
            <Tooltip />
            <Line type="monotone" dataKey="avgRating" stroke="#2563EB" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-4 font-display font-semibold">Top Rated Dishes</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={dishes?.top ?? []} layout="vertical" margin={{ left: 24 }}>
              <XAxis type="number" domain={[0, 5]} tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="avgRating" fill="#22C55E" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card p-5">
          <h2 className="mb-4 font-display font-semibold">Lowest Rated Dishes</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={dishes?.bottom ?? []} layout="vertical" margin={{ left: 24 }}>
              <XAxis type="number" domain={[0, 5]} tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="avgRating" fill="#EF4444" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

const ACCENTS: Record<string, string> = {
  primary: 'bg-primary-50 text-primary-600 dark:bg-primary-600/10',
  success: 'bg-success-50 text-success-600 dark:bg-success-600/10',
  warning: 'bg-warning-50 text-warning-600 dark:bg-warning-600/10',
  danger: 'bg-danger-50 text-danger-600 dark:bg-danger-600/10',
};

function StatCard({ icon: Icon, label, value, accent }: { icon: typeof Star; label: string; value: unknown; accent: string }) {
  return (
    <div className="card p-4">
      <span className={`mb-2 flex h-8 w-8 items-center justify-center rounded-lg ${ACCENTS[accent]}`}>
        <Icon className="h-4 w-4" />
      </span>
      <p className="text-xl font-bold">{String(value ?? '—')}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}
