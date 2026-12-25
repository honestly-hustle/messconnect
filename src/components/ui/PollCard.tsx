import { Check } from 'lucide-react';
import type { Poll } from '@/types';
import { useCastPollVote } from '@/hooks/usePolls';
import { formatDateTime } from '@/lib/format';

export default function PollCard({ poll }: { poll: Poll }) {
  const castVote = useCastPollVote();
  const counts = poll.vote_counts ?? [];
  const total = counts.reduce((a, b) => a + b, 0);
  const hasVoted = poll.my_vote_index != null;

  return (
    <div className="card p-5">
      <h3 className="text-lg font-semibold leading-snug">{poll.question}</h3>
      <div className="mt-3 space-y-2">
        {poll.options.map((option, i) => {
          const pct = total ? Math.round(((counts[i] ?? 0) / total) * 100) : 0;
          const isMine = poll.my_vote_index === i;
          return (
            <button
              key={i}
              type="button"
              disabled={hasVoted || castVote.isPending}
              onClick={() => castVote.mutate({ pollId: poll.id, optionIndex: i })}
              className={`relative flex min-h-11 w-full items-center justify-between gap-3 overflow-hidden rounded-xl border px-3.5 py-2 text-left text-sm transition-colors ${
                isMine ? 'border-primary-500 dark:border-primary-300' : 'border-ink-200 dark:border-ink-700'
              } enabled:hover:border-primary-400`}
            >
              {hasVoted && <span aria-hidden className="absolute inset-y-0 left-0 bg-primary-100 transition-[width] duration-500 dark:bg-primary-400/20" style={{ width: `${pct}%` }} />}
              <span className={`relative ${isMine ? 'font-semibold' : ''}`}>{option}</span>
              {hasVoted && <span className="relative flex items-center gap-1 font-medium tabular-nums">{isMine && <Check className="h-4 w-4" aria-label="Your vote" />}{pct}%</span>}
            </button>
          );
        })}
      </div>
      <p className="muted mt-3 text-xs">{total} vote{total === 1 ? '' : 's'}. Closes {formatDateTime(poll.ends_at)}.</p>
    </div>
  );
}
