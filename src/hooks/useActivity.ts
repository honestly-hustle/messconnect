import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { SuggestionStatus, IssueStatus } from '@/types';

export interface ActivityItem {
  id: string;
  kind: 'suggestion' | 'issue';
  title: string;
  status: SuggestionStatus | IssueStatus;
  created_at: string;
}

export function useMyActivity(limit = 8) {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['my-activity', session?.user.id, limit],
    enabled: !!session,
    queryFn: async () => {
      const [{ data: suggestions, error: sErr }, { data: issues, error: iErr }] = await Promise.all([
        supabase
          .from('suggestions')
          .select('id, title, status, created_at')
          .eq('created_by', session!.user.id)
          .order('created_at', { ascending: false })
          .limit(limit),
        supabase
          .from('issues')
          .select('id, title, status, created_at')
          .eq('reported_by', session!.user.id)
          .order('created_at', { ascending: false })
          .limit(limit),
      ]);
      if (sErr) throw sErr;
      if (iErr) throw iErr;

      const combined: ActivityItem[] = [
        ...(suggestions ?? []).map((s) => ({ ...s, kind: 'suggestion' as const })),
        ...(issues ?? []).map((i) => ({ ...i, kind: 'issue' as const })),
      ];
      return combined.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, limit);
    },
  });
}
