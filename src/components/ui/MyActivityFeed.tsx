import { Link } from 'react-router-dom';
import { Lightbulb, Wrench } from 'lucide-react';
import { useMyActivity } from '@/hooks/useActivity';
import { ISSUE_STATUS, SUGGESTION_STATUS } from '@/lib/labels';
import { timeAgo } from '@/lib/format';
import { ErrorState, Skeletons } from '@/components/ui/Page';
import type { IssueStatus, SuggestionStatus } from '@/types';

export default function MyActivityFeed({ limit = 5 }: { limit?: number }) {
  const { data, isPending, isError, refetch } = useMyActivity(limit);

  if (isPending) return <Skeletons count={1} className="h-24" />;
  if (isError) return <ErrorState what="your posts" onRetry={refetch} />;
  if (!data.length) return <p className="muted text-sm">Suggestions and issues you post show up here, with their status.</p>;

  return (
    <ul className="card divide-y divide-ink-100 dark:divide-ink-800">
      {data.map((item) => {
        const isSuggestion = item.kind === 'suggestion';
        const Icon = isSuggestion ? Lightbulb : Wrench;
        const status = isSuggestion ? SUGGESTION_STATUS[item.status as SuggestionStatus] : ISSUE_STATUS[item.status as IssueStatus];
        return (
          <li key={item.id}>
            <Link to={`/${item.kind}s/${item.id}`} className="flex items-center gap-3 px-4 py-3 text-sm first:rounded-t-2xl last:rounded-b-2xl hover:bg-ink-50 dark:hover:bg-ink-800/50">
              <Icon className="h-4 w-4 shrink-0 text-ink-400" aria-label={isSuggestion ? 'Suggestion' : 'Issue'} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{item.title}</span>
                <span className="muted text-xs">{timeAgo(item.created_at)}</span>
              </span>
              <span className={`badge ${status.color}`}>{status.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
