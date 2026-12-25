import { Link } from 'react-router-dom';
import { MessageCircle, Pin } from 'lucide-react';
import { CATEGORY, SUGGESTION_STATUS } from '@/lib/labels';
import { timeAgo } from '@/lib/format';
import SuggestionActions from '@/components/suggestions/SuggestionActions';
import VoteControl from '@/components/suggestions/VoteControl';
import type { Suggestion } from '@/types';

export function SuggestionBadges({ suggestion: s }: { suggestion: Suggestion }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {s.is_pinned && <span className="badge bg-warning-100 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300"><Pin className="h-3 w-3" /> Pinned</span>}
      <span className={`badge ${SUGGESTION_STATUS[s.status].color}`}>{SUGGESTION_STATUS[s.status].label}</span>
      <span className="badge badge-neutral">{CATEGORY[s.category]}</span>
      {s.vendor && <span className="badge badge-neutral">{s.vendor.name}</span>}
      {s.venue && <span className="badge badge-neutral">{s.venue.name}</span>}
    </div>
  );
}

export default function SuggestionCard({ suggestion: s }: { suggestion: Suggestion }) {
  return (
    <article className="card flex gap-3 p-4 pl-2.5">
      <VoteControl suggestion={s} />
      <div className="min-w-0 flex-1">
        <SuggestionBadges suggestion={s} />
        <Link to={`/suggestions/${s.id}`} className="group mt-2 block rounded-lg">
          <h3 className="break-words text-lg font-semibold leading-snug group-hover:text-primary-600 dark:group-hover:text-primary-300">{s.title}</h3>
          {s.description && <p className="muted mt-1 line-clamp-2 break-words text-sm">{s.description}</p>}
        </Link>
        <div className="muted mt-1 flex items-center gap-3 text-sm">
          <span className="min-w-0 truncate">{s.is_anonymous ? 'Anonymous' : s.author?.name ?? 'A student'}, {timeAgo(s.created_at)}</span>
          <Link to={`/suggestions/${s.id}`} className="ml-auto flex items-center gap-1.5 rounded-lg hover:text-ink-900 dark:hover:text-ink-100" aria-label={`${s.comment_count} comments`}>
            <MessageCircle className="h-4 w-4" /> {s.comment_count}
          </Link>
          <SuggestionActions suggestion={s} />
        </div>
      </div>
    </article>
  );
}
