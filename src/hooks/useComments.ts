import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { Comment } from '@/types';
import toast from 'react-hot-toast';
import { showError } from '@/lib/toast';
import { cleanSearch } from '@/lib/format';

export type CommentSort = 'newest' | 'most_liked';

export interface CommentWithReplies extends Comment {
  my_like?: boolean;
  replies: CommentWithReplies[];
}

export function buildTree(flat: Comment[], likedIds: Set<string>): CommentWithReplies[] {
  const byId = new Map<string, CommentWithReplies>();
  flat.forEach((c) => byId.set(c.id, { ...c, my_like: likedIds.has(c.id), replies: [] }));

  const roots: CommentWithReplies[] = [];
  byId.forEach((c) => {
    if (c.parent_comment_id && byId.has(c.parent_comment_id)) {
      byId.get(c.parent_comment_id)!.replies.push(c);
    } else {
      roots.push(c);
    }
  });
  return roots;
}

/** Conversations read top to bottom, whichever way the top-level comments are sorted. */
function repliesOldestFirst(nodes: CommentWithReplies[]): CommentWithReplies[] {
  return nodes.map((n) => ({ ...n, replies: repliesOldestFirst([...n.replies].sort((a, b) => a.created_at.localeCompare(b.created_at))) }));
}

export function useComments(target: { suggestionId?: string; issueId?: string }, sort: CommentSort = 'newest') {
  const { session } = useAuth();
  const key = target.suggestionId ? ['comments', 'suggestion', target.suggestionId] : ['comments', 'issue', target.issueId];

  return useQuery({
    queryKey: [...key, sort],
    enabled: !!(target.suggestionId || target.issueId),
    queryFn: async () => {
      let query = supabase.from('comments').select('*, author:users!comments_user_id_fkey(id, name, avatar_url, role)');
      query = target.suggestionId ? query.eq('suggestion_id', target.suggestionId) : query.eq('issue_id', target.issueId!);
      query = sort === 'most_liked'
        ? query.order('is_pinned', { ascending: false }).order('like_count', { ascending: false })
        : query.order('is_pinned', { ascending: false }).order('created_at', { ascending: false });

      const { data, error } = await query;
      if (error) throw error;
      const comments = data as unknown as Comment[];

      let likedIds = new Set<string>();
      if (session && comments.length) {
        const { data: likes } = await supabase
          .from('comment_likes')
          .select('comment_id')
          .eq('user_id', session.user.id)
          .in('comment_id', comments.map((c) => c.id));
        likedIds = new Set((likes ?? []).map((l) => l.comment_id));
      }

      return repliesOldestFirst(buildTree(comments, likedIds));
    },
  });
}

/** Matches `@partial name` against student profiles for the mention autocomplete. */
export function useMentionSearch(query: string) {
  const term = cleanSearch(query);
  return useQuery({
    queryKey: ['users', 'mention-search', term],
    enabled: term.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from('users').select('id, name, avatar_url').ilike('name', `%${term}%`).limit(5);
      if (error) throw error;
      return data;
    },
  });
}

export function usePostComment(target: { suggestionId?: string; issueId?: string }) {
  const { session } = useAuth();
  const qc = useQueryClient();
  const key = target.suggestionId ? ['comments', 'suggestion', target.suggestionId] : ['comments', 'issue', target.issueId];

  return useMutation({
    mutationFn: async (input: { content: string; parentCommentId?: string | null; mentionedUserIds?: string[] }) => {
      // Replies and mentions are notified by a database trigger.
      const { error } = await supabase.from('comments').insert({
        suggestion_id: target.suggestionId ?? null,
        issue_id: target.issueId ?? null,
        parent_comment_id: input.parentCommentId ?? null,
        user_id: session!.user.id,
        content: input.content,
        mentioned_user_ids: input.mentionedUserIds ?? [],
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ['suggestions'] });
    },
    onError: showError('Could not post comment'),
  });
}

export function useToggleCommentLike() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ commentId, liked }: { commentId: string; liked: boolean }) => {
      const likes = supabase.from('comment_likes');
      const { error } = liked
        ? await likes.delete().eq('comment_id', commentId).eq('user_id', session!.user.id)
        : await likes.insert({ comment_id: commentId, user_id: session!.user.id });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['comments'] }),
    onError: showError('Could not update like'),
  });
}

export function useTogglePinComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ commentId, pinned }: { commentId: string; pinned: boolean }) => {
      const { error } = await supabase.from('comments').update({ is_pinned: pinned }).eq('id', commentId);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Comment updated'); qc.invalidateQueries({ queryKey: ['comments'] }); },
    onError: showError('Could not pin comment'),
  });
}

export function useDeleteComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (commentId: string) => {
      const { error } = await supabase.from('comments').delete().eq('id', commentId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['comments'] }),
    onError: showError('Could not delete comment'),
  });
}
