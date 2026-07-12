import { motion } from 'framer-motion';
import { Vote } from 'lucide-react';
import type { Poll } from '@/types';
import { useCastPollVote } from '@/hooks/usePolls';

export default function PollCard({ poll }: { poll: Poll }) {
  const castVote = useCastPollVote();
  const counts = poll.vote_counts ?? new Array(poll.options.length).fill(0);
  const total = counts.reduce((a, b) => a + b, 0);
  const hasVoted = poll.my_vote_index !== null && poll.my_vote_index !== undefined;

  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center gap-2">
        <Vote className="h-4 w-4 text-primary-600" />
        <h3 className="font-display font-semibold">{poll.question}</h3>
      </div>

      <div className="space-y-2">
        {poll.options.map((option, i) => {
          const pct = total > 0 ? Math.round((counts[i] / total) * 100) : 0;
          const isMine = poll.my_vote_index === i;
          return (
            <button
              key={option}
              disabled={hasVoted}
              onClick={() => castVote.mutate({ pollId: poll.id, optionIndex: i })}
              className={`relative w-full overflow-hidden rounded-xl border text-left transition ${
                isMine ? 'border-primary-400' : 'border-slate-200 dark:border-slate-700'
              } ${hasVoted ? 'cursor-default' : 'hover:border-primary-400'}`}
            >
              {hasVoted && (
                <motion.div
                  className="absolute inset-y-0 left-0 bg-primary-50 dark:bg-primary-600/10"
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                />
              )}
              <div className="relative flex items-center justify-between px-3 py-2.5 text-sm">
                <span className={isMine ? 'font-semibold text-primary-700 dark:text-primary-400' : ''}>{option}</span>
                {hasVoted && <span className="text-xs font-medium text-slate-500">{pct}%</span>}
              </div>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-slate-400">
        {total} vote{total !== 1 ? 's' : ''} · ends {new Date(poll.ends_at).toLocaleDateString()}
      </p>
    </div>
  );
}
