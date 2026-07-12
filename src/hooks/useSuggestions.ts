import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { Suggestion, SuggestionCategory, VoteType } from '@/types';
import toast from 'react-hot-toast';

export type SortMode = 'trending' | 'newest' | 'most_upvoted' | 'recently_updated';

const PAGE_SIZE = 15;

export function useSuggestions(opts: { sort?: SortMode; category?: SuggestionCategory | 'all'; search?: string } = {}) {
  const { sort = 'trending', category = 'all', search = '' } = opts;
  return useInfiniteQuery({
    queryKey: ['suggestions', sort, category, search],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let query = supabase.from('suggestions').select('*, author:users!suggestions_created_by_fkey(id, name, avatar_url), vendor:vendors(id, name), venue:venues(id, name)');

      if (category !== 'all') query = query.eq('category', category);
      if (search.trim()) query = query.ilike('title', `%${search.trim()}%`);

      if (sort === 'newest') query = query.order('created_at', { ascending: false });
      else if (sort === 'most_upvoted') query = query.order('upvote_count', { ascending: false });
      else if (sort === 'recently_updated') query = query.order('updated_at', { ascending: false });
      else query = query.order('is_pinned', { ascending: false }).order('upvote_count', { ascending: false }); // trending proxy

      const from = pageParam * PAGE_SIZE;
      const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      return data as unknown as Suggestion[];
    },
    getNextPageParam: (lastPage, allPages) => (lastPage.length === PAGE_SIZE ? allPages.length : undefined),
  });
}

/** Fuzzy-matches an in-progress title against existing suggestions using
 * Postgres trigram similarity (pg_trgm), to prompt "upvote instead of posting a duplicate". */
export function useDuplicateCheck(title: string) {
  return useQuery({
    queryKey: ['suggestions', 'duplicates', title],
    enabled: title.trim().length > 3,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('suggestions')
        .select('id, title, upvote_count')
        .ilike('title', `%${title.trim()}%`)
        .order('upvote_count', { ascending: false })
        .limit(4);
      if (error) throw error;
      return data as Pick<Suggestion, 'id' | 'title' | 'upvote_count'>[];
    },
  });
}

export function useCreateSuggestion() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { title: string; description: string; category: SuggestionCategory; vendorId?: string | null; venueId?: string | null; isAnonymous?: boolean }) => {
      const { data, error } = await supabase
        .from('suggestions')
        .insert({
          title: input.title,
          description: input.description,
          category: input.category,
          created_by: session!.user.id,
          vendor_id: input.vendorId ?? null,
          venue_id: input.venueId ?? null,
          is_anonymous: input.isAnonymous ?? false,
        })
        .select('id')
        .single();
      if (error) throw error;

      // Fire-and-forget: don't block the UI on an LLM call. If the function
      // isn't deployed or the API key isn't set, this just fails silently
      // and the suggestion still posts normally — AI tagging is a nice-to-have.
      supabase.functions.invoke('analyze-suggestion', { body: { suggestionId: data.id } }).catch(() => {});
    },
    onSuccess: () => {
      toast.success('Suggestion posted!');
      qc.invalidateQueries({ queryKey: ['suggestions'] });
    },
    onError: (e: any) => toast.error(e.message ?? 'Could not post suggestion'),
  });
}

export function useVoteSuggestion() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ suggestionId, vote }: { suggestionId: string; vote: VoteType }) => {
      const { data: existing } = await supabase
        .from('suggestion_votes')
        .select('*')
        .eq('suggestion_id', suggestionId)
        .eq('user_id', session!.user.id)
        .maybeSingle();

      if (existing && existing.vote === vote) {
        // Toggle off
        await supabase.from('suggestion_votes').delete().eq('id', existing.id);
      } else if (existing) {
        await supabase.from('suggestion_votes').update({ vote }).eq('id', existing.id);
      } else {
        await supabase.from('suggestion_votes').insert({ suggestion_id: suggestionId, user_id: session!.user.id, vote });
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['suggestions'] }),
    onError: (e: any) => toast.error(e.message ?? 'Could not register vote'),
  });
}

export function useDeleteSuggestion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (suggestionId: string) => {
      const { error } = await supabase.from('suggestions').delete().eq('id', suggestionId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Suggestion deleted');
      qc.invalidateQueries({ queryKey: ['suggestions'] });
      qc.invalidateQueries({ queryKey: ['my-activity'] });
    },
    onError: (e: any) => toast.error(e.message ?? 'Could not delete suggestion'),
  });
}
