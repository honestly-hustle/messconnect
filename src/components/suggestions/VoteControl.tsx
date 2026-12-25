import { ArrowBigDown, ArrowBigUp } from 'lucide-react';
import { useMyVotes, useVoteSuggestion } from '@/hooks/useSuggestions';
import type { Suggestion, VoteType } from '@/types';

export default function VoteControl({ suggestion }: { suggestion: Suggestion }) {
  const { data: votes } = useMyVotes();
  const vote = useVoteSuggestion();
  const mine = votes?.[suggestion.id];

  function cast(type: VoteType) {
    vote.mutate({ suggestionId: suggestion.id, prev: mine, next: mine === type ? undefined : type });
  }

  const button = 'flex h-10 w-10 items-center justify-center rounded-xl transition-colors disabled:opacity-60';
  // Wait for the current vote before allowing a change, or the counts would drift.
  const disabled = !votes || vote.isPending;

  return (
    <div className="flex w-10 shrink-0 flex-col items-center">
      <button type="button" disabled={disabled} aria-pressed={mine === 'up'} aria-label="Upvote" onClick={() => cast('up')} className={`${button} hover:bg-primary-50 dark:hover:bg-primary-400/15`}>
        <ArrowBigUp className={`h-7 w-7 ${mine === 'up' ? 'fill-primary-600 text-primary-600 dark:fill-primary-300 dark:text-primary-300' : 'text-ink-400'}`} />
      </button>
      <span className="font-display text-lg font-bold leading-none tabular-nums" aria-label="Score">{suggestion.upvote_count - suggestion.downvote_count}</span>
      <button type="button" disabled={disabled} aria-pressed={mine === 'down'} aria-label="Downvote" onClick={() => cast('down')} className={`${button} hover:bg-danger-50 dark:hover:bg-danger-500/15`}>
        <ArrowBigDown className={`h-7 w-7 ${mine === 'down' ? 'fill-danger-500 text-danger-500' : 'text-ink-400'}`} />
      </button>
    </div>
  );
}
