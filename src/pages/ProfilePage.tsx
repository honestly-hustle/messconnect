import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { LogOut } from 'lucide-react';
import { useMyActivity } from '@/hooks/useActivity';
import { Lightbulb, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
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

export default function ProfilePage() {
  const { profile, signOut } = useAuth();

  const { data: stats } = useQuery({
    queryKey: ['profile-stats', profile?.id],
    enabled: !!profile,
    queryFn: async () => {
      const [{ count: suggestions }, { count: votes }, { count: ratings }, { count: issuesReported }] = await Promise.all([
        supabase.from('suggestions').select('*', { count: 'exact', head: true }).eq('created_by', profile!.id),
        supabase.from('suggestion_votes').select('*', { count: 'exact', head: true }).eq('user_id', profile!.id),
        supabase.from('ratings').select('*', { count: 'exact', head: true }).eq('user_id', profile!.id),
        supabase.from('issues').select('*', { count: 'exact', head: true }).eq('reported_by', profile!.id),
      ]);
      return { suggestions: suggestions ?? 0, votes: votes ?? 0, ratings: ratings ?? 0, issuesReported: issuesReported ?? 0 };
    },
  });

  const { data: activity, isLoading: activityLoading } = useMyActivity(30);

  if (!profile) return null;

  return (
    <div className="space-y-6">
      <div className="card flex items-center gap-4 p-6">
        <img src={profile.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${profile.name}`} className="h-16 w-16 rounded-full" />
        <div className="flex-1">
          <h1 className="font-display text-xl font-bold">{profile.name}</h1>
          <p className="text-sm text-slate-500">{profile.roll_number} · {profile.branch} · Year {profile.year} · {profile.hostel}</p>
        </div>
        <button onClick={signOut} className="btn-secondary">
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Suggestions" value={stats?.suggestions ?? 0} />
        <StatCard label="Votes Given" value={stats?.votes ?? 0} />
        <StatCard label="Meals Rated" value={stats?.ratings ?? 0} />
        <StatCard label="Issues Reported" value={stats?.issuesReported ?? 0} />
      </div>

      <div className="card p-6">
        <h2 className="mb-4 font-display font-semibold">My Activity</h2>
        {activityLoading && <div className="space-y-2">{[...Array(3)].map((_, i) => <div key={i} className="skeleton h-10 w-full" />)}</div>}
        {!activityLoading && !activity?.length && (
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
              <span className="shrink-0 text-xs text-slate-400">{new Date(item.created_at).toLocaleDateString()}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="card p-4 text-center">
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}
