import { CheckCircle2 } from 'lucide-react';
import { useImplementedSuggestions } from '@/hooks/useLeaderboard';

export default function YouSaidWeDidPage() {
  const { data: suggestions, isLoading } = useImplementedSuggestions();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold">You Said, We Did</h1>
        <p className="text-sm text-slate-500">Suggestions the committee has actually acted on.</p>
      </div>

      {isLoading && <div className="space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="skeleton h-20 w-full" />)}</div>}

      {!isLoading && !suggestions?.length && (
        <div className="card p-10 text-center text-sm text-slate-500">Nothing implemented yet — check back soon.</div>
      )}

      <div className="space-y-3">
        {suggestions?.map((s) => (
          <div key={s.id} className="card flex items-start gap-3 p-4">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success-50 text-success-600 dark:bg-success-600/10">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display font-semibold">{s.title}</h3>
              {s.description && <p className="mt-1 text-sm text-slate-500">{s.description}</p>}
              <p className="mt-2 text-xs text-slate-400">
                Requested by {s.upvote_count} student{s.upvote_count !== 1 ? 's' : ''}
                {s.implemented_at && ` · Implemented ${new Date(s.implemented_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
