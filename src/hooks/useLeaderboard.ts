import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Suggestion } from '@/types';

export interface LeaderboardEntry {
  id: string;
  name: string;
  avatar_url: string | null;
  hostel: string | null;
  branch: string | null;
  accepted_suggestions: number;
  implemented_suggestions: number;
  upvotes_received: number;
  comments_count: number;
  resolved_issues: number;
  score: number;
}

export function useLeaderboard() {
  return useQuery({
    queryKey: ['leaderboard'],
    queryFn: async () => {
      const { data, error } = await supabase.from('leaderboard').select('*').order('score', { ascending: false }).limit(50);
      if (error) throw error;
      return data as LeaderboardEntry[];
    },
  });
}

export function useImplementedSuggestions() {
  return useQuery({
    queryKey: ['suggestions', 'implemented'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('suggestions')
        .select('*, author:users!suggestions_created_by_fkey(id, name, avatar_url)')
        .eq('status', 'implemented')
        .order('implemented_at', { ascending: false });
      if (error) throw error;
      return data as unknown as Suggestion[];
    },
  });
}
