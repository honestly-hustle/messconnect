import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { ArrowBigUp, ArrowBigDown, Trash2 } from 'lucide-react';
import { SUGGESTION_STATUS_COLORS, type Suggestion } from '@/types';
import { useVoteSuggestion, useDeleteSuggestion } from '@/hooks/useSuggestions';
import { useAuth } from '@/contexts/AuthContext';
import CommentThread from '@/components/ui/CommentThread';

export default function SuggestionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const vote = useVoteSuggestion();
  const deleteSuggestion = useDeleteSuggestion();

  const { data: suggestion, isLoading } = useQuery({
    queryKey: ['suggestion', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('suggestions')
        .select('*, author:users!suggestions_created_by_fkey(id, name, avatar_url)')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data as unknown as Suggestion;
    },
    enabled: !!id,
  });

  if (isLoading) return <div className="skeleton h-40 w-full" />;
  if (!suggestion) return <p className="text-sm text-slate-500">Suggestion not found.</p>;

  const canDelete = profile?.id === suggestion.created_by && suggestion.status === 'pending';

  async function handleDelete() {
    if (!confirm('Delete this suggestion? This can\'t be undone.')) return;
    await deleteSuggestion.mutateAsync(suggestion!.id);
    navigate('/suggestions');
  }

  return (
    <div className="space-y-6">
      <div className="card flex gap-4 p-6">
        <div className="flex flex-col items-center gap-1 pt-1">
          <button onClick={() => vote.mutate({ suggestionId: suggestion.id, vote: 'up' })} className="rounded-lg p-1 hover:bg-primary-50 dark:hover:bg-primary-600/10">
            <ArrowBigUp className={`h-7 w-7 ${suggestion.my_vote === 'up' ? 'fill-primary-600 text-primary-600' : 'text-slate-400'}`} />
          </button>
          <span className="font-semibold">{suggestion.upvote_count - suggestion.downvote_count}</span>
          <button onClick={() => vote.mutate({ suggestionId: suggestion.id, vote: 'down' })} className="rounded-lg p-1 hover:bg-danger-50 dark:hover:bg-danger-600/10">
            <ArrowBigDown className={`h-7 w-7 ${suggestion.my_vote === 'down' ? 'fill-danger-600 text-danger-600' : 'text-slate-400'}`} />
          </button>
        </div>
        <div className="flex-1">
          <div className="flex items-start justify-between gap-2">
            <span className={`badge ${SUGGESTION_STATUS_COLORS[suggestion.status]}`}>{suggestion.status.replace('_', ' ')}</span>
            {canDelete && (
              <button
                onClick={handleDelete}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-danger-600 hover:bg-danger-50 dark:hover:bg-danger-600/10"
                title="Delete suggestion"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            )}
          </div>
          <h1 className="mt-2 font-display text-xl font-bold">{suggestion.title}</h1>
          {suggestion.description && <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{suggestion.description}</p>}
          <p className="mt-3 text-xs text-slate-400">
            Suggested by {suggestion.is_anonymous ? 'Anonymous' : suggestion.author?.name} on {new Date(suggestion.created_at).toLocaleDateString()}
          </p>
        </div>
      </div>

      <div className="card p-6">
        <CommentThread suggestionId={suggestion.id} />
      </div>
    </div>
  );
}
