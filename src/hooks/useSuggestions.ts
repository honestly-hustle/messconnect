import { useInfiniteQuery, useQuery, useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { supabase, AI_ENABLED } from '@/lib/supabase';
import { cleanSearch } from '@/lib/format';
import { showError } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import { useDebounced } from '@/hooks/useDebounced';
import type { Suggestion, SuggestionCategory, VoteType } from '@/types';

export type SortMode = 'trending' | 'newest' | 'recently_updated';

const PAGE_SIZE = 15;
export const SUGGESTION_COLUMNS =
  'id, title, description, category, status, upvote_count, downvote_count, comment_count, is_pinned, is_anonymous, merged_into, implemented_at, ai_sentiment, created_at, updated_at, ' +
  'author:users!suggestions_author_id_fkey(id, name, avatar_url), vendor:vendors(id, name), venue:venues(id, name)';

export function useSuggestions(
  opts: { sort?: SortMode; category?: SuggestionCategory | 'all'; search?: string; ids?: string[]; enabled?: boolean } = {}
) {
  const { sort = 'trending', category = 'all', ids, enabled = true } = opts;
  const search = cleanSearch(opts.search ?? '');
  return useInfiniteQuery({
    queryKey: ['suggestions', 'list', sort, category, search, ids ?? null],
    enabled,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let query = supabase.from('suggestions').select(SUGGESTION_COLUMNS).is('merged_into', null);
      if (category !== 'all') query = query.eq('category', category);
      if (search) query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%`);
      if (ids) query = query.in('id', ids);

      if (sort === 'newest') query = query.order('created_at', { ascending: false });
      else if (sort === 'recently_updated') query = query.order('updated_at', { ascending: false });
      else query = query.order('is_pinned', { ascending: false }).order('upvote_count', { ascending: false }).order('created_at', { ascending: false });

      const from = pageParam * PAGE_SIZE;
      const { data, error } = await query.order('id').range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      return data as unknown as Suggestion[];
    },
    getNextPageParam: (lastPage, allPages) => (lastPage.length === PAGE_SIZE ? allPages.length : undefined),
  });
}

export function useSuggestion(id: string | undefined) {
  return useQuery({
    queryKey: ['suggestion', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from('suggestions').select(SUGGESTION_COLUMNS).eq('id', id!).maybeSingle();
      if (error) throw error;
      return data as unknown as Suggestion | null;
    },
  });
}

export function useImplementedSuggestions() {
  return useQuery({
    queryKey: ['suggestions', 'implemented'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('suggestions')
        .select(SUGGESTION_COLUMNS)
        .eq('status', 'implemented')
        .order('implemented_at', { ascending: false, nullsFirst: false })
        .limit(100);
      if (error) throw error;
      return data as unknown as Suggestion[];
    },
  });
}

/** Trigram match against existing titles, to prompt "vote for that one instead". */
export function useDuplicateCheck(title: string) {
  const debounced = useDebounced(title.trim());
  return useQuery({
    queryKey: ['similar-suggestions', debounced],
    enabled: debounced.length > 3,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('similar_suggestions', { p_title: debounced });
      if (error) throw error;
      return data as Pick<Suggestion, 'id' | 'title' | 'upvote_count'>[];
    },
  });
}

export function useCreateSuggestion() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { title: string; description: string; category: SuggestionCategory; vendorId: string | null; venueId: string | null; isAnonymous: boolean }) => {
      const { data, error } = await supabase
        .from('suggestions')
        .insert({
          title: input.title.trim(),
          description: input.description.trim() || null,
          category: input.category,
          created_by: session!.user.id,
          vendor_id: input.vendorId,
          venue_id: input.venueId,
          is_anonymous: input.isAnonymous,
        })
        .select('id')
        .single();
      if (error) throw error;

      // Not awaited: tagging is a bonus and must never hold up or fail the post.
      if (AI_ENABLED) supabase.functions.invoke('analyze-suggestion', { body: { suggestionId: data.id } }).catch(() => {});
    },
    onSuccess: () => {
      toast.success('Suggestion posted');
      qc.invalidateQueries({ queryKey: ['suggestions'] });
      qc.invalidateQueries({ queryKey: ['my-activity'] });
    },
    onError: showError('Could not post your suggestion'),
  });
}

// ---------------------------------------------------------------------
// Votes
// ---------------------------------------------------------------------
type VoteMap = Record<string, VoteType>;

export function useMyVotes() {
  return useQuery({
    queryKey: ['my-votes'],
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.from('suggestion_votes').select('suggestion_id, vote').order('created_at', { ascending: false });
      if (error) throw error;
      return Object.fromEntries(data.map((v) => [v.suggestion_id, v.vote])) as VoteMap;
    },
  });
}

/** Count changes when a vote goes from `prev` to `next` (undefined = no vote). */
export function voteDelta(prev: VoteType | undefined, next: VoteType | undefined) {
  return {
    up: Number(next === 'up') - Number(prev === 'up'),
    down: Number(next === 'down') - Number(prev === 'down'),
  };
}

export function useVoteSuggestion() {
  const { session } = useAuth();
  const qc = useQueryClient();

  /** Shows the change at once. Lists keep their order until the next load, so cards don't jump. */
  function apply(id: string, prev: VoteType | undefined, next: VoteType | undefined) {
    const d = voteDelta(prev, next);
    const patch = (s: Suggestion) =>
      s.id === id ? { ...s, upvote_count: s.upvote_count + d.up, downvote_count: s.downvote_count + d.down } : s;
    qc.setQueryData<VoteMap>(['my-votes'], (map = {}) => {
      const copy = { ...map };
      if (next) copy[id] = next;
      else delete copy[id];
      return copy;
    });
    qc.setQueriesData<InfiniteData<Suggestion[]>>({ queryKey: ['suggestions', 'list'] }, (old) =>
      old ? { ...old, pages: old.pages.map((page) => page.map(patch)) } : old
    );
    qc.setQueryData<Suggestion | null>(['suggestion', id], (old) => (old ? patch(old) : old));
  }

  return useMutation({
    mutationFn: async ({ suggestionId, prev, next }: { suggestionId: string; prev?: VoteType; next?: VoteType }) => {
      void prev;
      const votes = supabase.from('suggestion_votes');
      const { error } = next
        ? await votes.upsert({ suggestion_id: suggestionId, user_id: session!.user.id, vote: next }, { onConflict: 'suggestion_id,user_id' })
        : await votes.delete().eq('suggestion_id', suggestionId).eq('user_id', session!.user.id);
      if (error) throw error;
    },
    onMutate: ({ suggestionId, prev, next }) => apply(suggestionId, prev, next),
    onError: (e, { suggestionId, prev, next }) => {
      apply(suggestionId, next, prev);
      showError('Could not save your vote')(e);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['suggestions'], refetchType: 'none' });
      qc.invalidateQueries({ queryKey: ['my-activity', 'stats'] });
    },
  });
}

// ---------------------------------------------------------------------
// Saved suggestions
// ---------------------------------------------------------------------
export function useBookmarks() {
  return useQuery({
    queryKey: ['bookmarks'],
    queryFn: async () => {
      const { data, error } = await supabase.from('bookmarks').select('suggestion_id');
      if (error) throw error;
      return data.map((b) => b.suggestion_id as string);
    },
  });
}

export function useToggleBookmark() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, saved }: { id: string; saved: boolean }) => {
      const bookmarks = supabase.from('bookmarks');
      const { error } = saved
        ? await bookmarks.delete().eq('suggestion_id', id).eq('user_id', session!.user.id)
        : await bookmarks.insert({ suggestion_id: id, user_id: session!.user.id });
      if (error) throw error;
    },
    onSuccess: (_, { saved }) => {
      toast.success(saved ? 'Removed from saved' : 'Saved');
      qc.invalidateQueries({ queryKey: ['bookmarks'] });
    },
    onError: showError('Could not update saved suggestions'),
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
      qc.invalidateQueries({ queryKey: ['admin', 'suggestions'] });
      qc.invalidateQueries({ queryKey: ['my-activity'] });
    },
    onError: showError('Could not delete the suggestion'),
  });
}
