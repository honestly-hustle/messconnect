import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Announcement } from '@/types';

export function useAnnouncements(limit = 5) {
  return useQuery({
    queryKey: ['announcements', limit],
    queryFn: async () => {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from('announcements')
        .select('*')
        .lte('starts_at', nowIso)
        .or(`ends_at.is.null,ends_at.gte.${nowIso}`)
        .order('is_highlighted', { ascending: false })
        .order('starts_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data as Announcement[];
    },
  });
}
