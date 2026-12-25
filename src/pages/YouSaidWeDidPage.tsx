import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useImplementedSuggestions } from '@/hooks/useSuggestions';
import { formatDate } from '@/lib/format';
import { EmptyState, ErrorState, PageHeader, Skeletons } from '@/components/ui/Page';

export default function YouSaidWeDidPage() {
  const { data: suggestions, isPending, isError, refetch } = useImplementedSuggestions();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="You said, we did" hint="Student suggestions the committee has put into practice." />
      {isPending && <Skeletons className="h-20" />}
      {isError && <ErrorState what="this list" onRetry={refetch} />}
      {suggestions && !suggestions.length && <EmptyState title="Nothing here yet" hint="The first suggestion that gets done will show up here." />}
      <ul className="space-y-3">
        {suggestions?.map((s) => (
          <li key={s.id}>
            <Link to={`/suggestions/${s.id}`} className="card flex gap-3 p-4 hover:bg-ink-50 dark:hover:bg-ink-800/50">
              <Check className="mt-0.5 h-5 w-5 shrink-0 text-success-600 dark:text-success-300" />
              <div className="min-w-0">
                <h2 className="break-words font-semibold">{s.title}</h2>
                <p className="muted mt-0.5 text-sm">{s.upvote_count} vote{s.upvote_count === 1 ? '' : 's'}{s.implemented_at && `, done ${formatDate(s.implemented_at)}`}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
