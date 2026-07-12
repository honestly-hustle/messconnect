import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { Comment } from '@/types';
import toast from 'react-hot-toast';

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

export function useComments(target: { suggestionId?: string; issueId?: string }, sort: CommentSort = 'newest') {
  const { session } = useAuth();
  const key = target.suggestionId ? ['comments', 'suggestion', target.suggestionId] : ['comments', 'issue', target.issueId];

  return useQuery({
    queryKey: [...key, sort],
    enabled: !!(target.suggestionId || target.issueId),
    queryFn: async () => {
      let query = supabase.from('comments').select('*, author:users(id, name, avatar_url, role)');
      query = target.suggestionId ? query.eq('suggestion_id', target.suggestionId) : query.eq('issue_id', target.issueId!);
      query = sort === 'most_liked'
        ? query.order('is_pinned', { ascending: false }).order('like_count', { ascending: false })
        : query.order('is_pinned', { ascending: false }).order('created_at', { ascending: true });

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

      return buildTree(comments, likedIds);
    },
  });
}

/** Matches `@partial name` against student profiles for the mention autocomplete. */
export function useMentionSearch(query: string) {
  return useQuery({
    queryKey: ['users', 'mention-search', query],
    enabled: query.trim().length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from('users').select('id, name, avatar_url').ilike('name', `%${query.trim()}%`).limit(5);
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
      const { data: comment, error } = await supabase
        .from('comments')
        .insert({
          suggestion_id: target.suggestionId ?? null,
          issue_id: target.issueId ?? null,
          parent_comment_id: input.parentCommentId ?? null,
          user_id: session!.user.id,
          content: input.content,
          mentioned_user_ids: input.mentionedUserIds ?? [],
        })
        .select('id, content')
        .single();
      if (error) throw error;

      // Notify whoever's being replied to (skip self-replies).
      if (input.parentCommentId) {
        const { data: parent } = await supabase.from('comments').select('user_id').eq('id', input.parentCommentId).single();
        if (parent && parent.user_id !== session!.user.id) {
          await supabase.from('notifications').insert({
            user_id: parent.user_id,
            type: 'comment_reply',
            title: 'Someone replied to your comment',
            body: input.content,
            link_url: target.suggestionId ? `/suggestions/${target.suggestionId}` : `/issues/${target.issueId}`,
          });
        }
      }

      // Notify mentioned users (skip self-mentions).
      const mentioned = (input.mentionedUserIds ?? []).filter((id) => id !== session!.user.id);
      if (mentioned.length) {
        await supabase.from('notifications').insert(
          mentioned.map((userId) => ({
            user_id: userId,
            type: 'mention',
            title: 'You were mentioned in a comment',
            body: input.content,
            link_url: target.suggestionId ? `/suggestions/${target.suggestionId}` : `/issues/${target.issueId}`,
          }))
        );
      }

      return comment;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    onError: (e: any) => toast.error(e.message ?? 'Could not post comment'),
  });
}

export function useToggleCommentLike() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ commentId, liked }: { commentId: string; liked: boolean }) => {
      if (liked) {
        await supabase.from('comment_likes').delete().eq('comment_id', commentId).eq('user_id', session!.user.id);
      } else {
        await supabase.from('comment_likes').insert({ comment_id: commentId, user_id: session!.user.id });
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['comments'] }),
    onError: (e: any) => toast.error(e.message ?? 'Could not update like'),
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
    onError: (e: any) => toast.error(e.message ?? 'Could not pin comment'),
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
    onError: (e: any) => toast.error(e.message ?? 'Could not delete comment'),
  });
}
