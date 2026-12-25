import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { supabase } from '@/lib/supabase';
import { showError } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import type { Poll } from '@/types';

/** Adds vote totals and the caller's own vote. Who else voted for what stays private. */
export async function withResults(polls: Poll[]): Promise<Poll[]> {
  if (!polls.length) return [];
  const ids = polls.map((p) => p.id);
  const [results, mine] = await Promise.all([
    supabase.rpc('poll_results', { p_poll_ids: ids }),
    supabase.from('poll_votes').select('poll_id, option_index').in('poll_id', ids),
  ]);
  if (results.error) throw results.error;
  if (mine.error) throw mine.error;
  const rows = results.data as { poll_id: string; option_index: number; votes: number }[];
  return polls.map((poll) => ({
    ...poll,
    vote_counts: poll.options.map((_, i) => rows.find((r) => r.poll_id === poll.id && r.option_index === i)?.votes ?? 0),
    my_vote_index: mine.data.find((v) => v.poll_id === poll.id)?.option_index ?? null,
  }));
}

export function useActivePolls() {
  return useQuery({
    queryKey: ['polls', 'active'],
    queryFn: async () => {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from('polls').select('*').lte('starts_at', now).gt('ends_at', now).order('created_at', { ascending: false }).limit(5);
      if (error) throw error;
      return withResults(data as Poll[]);
    },
  });
}

export function useCastPollVote() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ pollId, optionIndex }: { pollId: string; optionIndex: number }) => {
      const { error } = await supabase.from('poll_votes').insert({ poll_id: pollId, user_id: session!.user.id, option_index: optionIndex });
      if (error) throw error.code === '23505' ? new Error('You already voted in this poll.') : error;
    },
    onSuccess: () => toast.success('Vote cast'),
    onError: showError('Could not cast your vote'),
    onSettled: () => qc.invalidateQueries({ queryKey: ['polls'] }),
  });
}
