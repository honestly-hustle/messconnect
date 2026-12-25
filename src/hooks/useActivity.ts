import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { SuggestionStatus, IssueStatus } from '@/types';

export interface ActivityItem {
  id: string;
  kind: 'suggestion' | 'issue';
  title: string;
  status: SuggestionStatus | IssueStatus;
  created_at: string;
}

export function useMyActivity(limit = 5) {
  return useQuery({
    queryKey: ['my-activity', limit],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_activity', { p_limit: limit });
      if (error) throw error;
      return data as ActivityItem[];
    },
  });
}

export function useMyStats() {
  return useQuery({
    queryKey: ['my-activity', 'stats'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_stats');
      if (error) throw error;
      return data as { suggestions: number; votes: number; ratings: number; issues: number };
    },
  });
}

/** Authors are not readable (posts can be anonymous), so ask the database "is this mine?". */
export function useIsMyPost(id: string | undefined) {
  return useQuery({
    queryKey: ['is-my-post', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('is_my_post', { p_id: id });
      if (error) throw error;
      return data as boolean;
    },
  });
}
