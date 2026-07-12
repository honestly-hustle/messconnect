import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { Poll } from '@/types';
import toast from 'react-hot-toast';

export function useActivePolls() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['polls', 'active', session?.user.id],
    queryFn: async () => {
      const { data: polls, error } = await supabase
        .from('polls')
        .select('*')
        .gt('ends_at', new Date().toISOString())
        .order('created_at', { ascending: false });
      if (error) throw error;

      const results: Poll[] = [];
      for (const poll of polls ?? []) {
        const { data: votes } = await supabase.from('poll_votes').select('option_index, user_id').eq('poll_id', poll.id);
        const counts = new Array(poll.options.length).fill(0);
        let myVoteIndex: number | null = null;
        (votes ?? []).forEach((v) => {
          counts[v.option_index] += 1;
          if (session && v.user_id === session.user.id) myVoteIndex = v.option_index;
        });
        results.push({ ...poll, vote_counts: counts, my_vote_index: myVoteIndex });
      }
      return results;
    },
  });
}

export function useCastPollVote() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ pollId, optionIndex }: { pollId: string; optionIndex: number }) => {
      const { error } = await supabase.from('poll_votes').insert({ poll_id: pollId, user_id: session!.user.id, option_index: optionIndex });
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Vote cast!'); qc.invalidateQueries({ queryKey: ['polls'] }); },
    onError: (e: any) => {
      if (e.code === '23505') toast.error('You already voted in this poll.');
      else toast.error(e.message ?? 'Could not cast vote');
    },
  });
}
