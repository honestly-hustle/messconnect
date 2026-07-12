import { Link } from 'react-router-dom';
import { ArrowBigUp, ArrowBigDown, MessageCircle, Bookmark, Share2 } from 'lucide-react';
import type { Suggestion } from '@/types';
import { SUGGESTION_STATUS_COLORS } from '@/types';
import { useVoteSuggestion } from '@/hooks/useSuggestions';

const CATEGORY_LABEL: Record<string, string> = {
  food_breakfast: 'Breakfast', food_lunch: 'Lunch', food_dinner: 'Dinner', food_snacks: 'Snacks',
  facilities_cleanliness: 'Cleanliness', facilities_staff: 'Staff',
  facilities_infrastructure: 'Infrastructure', facilities_water: 'Water', other: 'Other',
};

export default function SuggestionCard({ suggestion }: { suggestion: Suggestion }) {
  const vote = useVoteSuggestion();

  return (
    <div className="card flex gap-4 p-4 transition hover:shadow-glow">
      <div className="flex flex-col items-center gap-1 pt-1">
        <button onClick={() => vote.mutate({ suggestionId: suggestion.id, vote: 'up' })} className="rounded-lg p-1 hover:bg-primary-50 dark:hover:bg-primary-600/10">
          <ArrowBigUp className={`h-6 w-6 ${suggestion.my_vote === 'up' ? 'fill-primary-600 text-primary-600' : 'text-slate-400'}`} />
        </button>
        <span className="text-sm font-semibold">{suggestion.upvote_count - suggestion.downvote_count}</span>
        <button onClick={() => vote.mutate({ suggestionId: suggestion.id, vote: 'down' })} className="rounded-lg p-1 hover:bg-danger-50 dark:hover:bg-danger-600/10">
          <ArrowBigDown className={`h-6 w-6 ${suggestion.my_vote === 'down' ? 'fill-danger-600 text-danger-600' : 'text-slate-400'}`} />
        </button>
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <span className={`badge ${SUGGESTION_STATUS_COLORS[suggestion.status]}`}>{suggestion.status.replace('_', ' ')}</span>
          <span className="badge bg-slate-100 text-slate-500 dark:bg-slate-800">{CATEGORY_LABEL[suggestion.category]}</span>
          {suggestion.vendor && <span className="badge bg-slate-100 text-slate-500 dark:bg-slate-800">{suggestion.vendor.name}</span>}
          {suggestion.venue && <span className="badge bg-slate-100 text-slate-500 dark:bg-slate-800">{suggestion.venue.name}</span>}
          {suggestion.is_pinned && <span className="badge bg-warning-50 text-warning-600">Pinned</span>}
        </div>
        <Link to={`/suggestions/${suggestion.id}`} className="block">
          <h3 className="font-display font-semibold leading-snug hover:text-primary-600">{suggestion.title}</h3>
          {suggestion.description && (
            <p className="mt-1 line-clamp-2 text-sm text-slate-500">{suggestion.description}</p>
          )}
        </Link>
        <div className="mt-3 flex items-center gap-4 text-xs text-slate-400">
          <span>by {suggestion.is_anonymous ? 'Anonymous' : suggestion.author?.name ?? 'a student'}</span>
          <span className="flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5" /> {suggestion.comment_count}</span>
          <button className="flex items-center gap-1 hover:text-primary-600"><Bookmark className="h-3.5 w-3.5" /></button>
          <button className="flex items-center gap-1 hover:text-primary-600"><Share2 className="h-3.5 w-3.5" /></button>
        </div>
      </div>
    </div>
  );
}
