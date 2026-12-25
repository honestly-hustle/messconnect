import { useState } from 'react';
import { ShieldCheck, Heart, MessageSquareReply, Pin, PinOff, Trash2 } from 'lucide-react';
import {
  useComments, usePostComment, useToggleCommentLike, useTogglePinComment, useDeleteComment,
  type CommentWithReplies, type CommentSort,
} from '@/hooks/useComments';
import { useAuth } from '@/contexts/AuthContext';
import { timeAgo } from '@/lib/format';
import Avatar from '@/components/ui/Avatar';
import MentionInput from '@/components/ui/MentionInput';
import { ErrorState, Segmented } from '@/components/ui/Page';

const SORTS: { value: CommentSort; label: string }[] = [{ value: 'newest', label: 'Newest' }, { value: 'most_liked', label: 'Most liked' }];

function countAll(comments: CommentWithReplies[]): number {
  return comments.reduce((sum, c) => sum + 1 + countAll(c.replies), 0);
}

export default function CommentThread({ suggestionId, issueId }: { suggestionId?: string; issueId?: string }) {
  const [sort, setSort] = useState<CommentSort>('newest');
  const { data: comments, isLoading, isError, refetch } = useComments({ suggestionId, issueId }, sort);
  const postComment = usePostComment({ suggestionId, issueId });

  const total = comments ? countAll(comments) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Comments {total > 0 && <span className="muted font-medium">{total}</span>}</h2>
        {total > 1 && <Segmented label="Sort comments" value={sort} options={SORTS} onChange={setSort} />}
      </div>

      <MentionInput
        placeholder="Add a comment, @ to mention"
        onSubmit={(content, mentionedUserIds) => postComment.mutateAsync({ content, mentionedUserIds })}
      />

      {isLoading && <div className="skeleton h-16 w-full" />}

      <div className="space-y-3">
        {comments?.map((c) => (
          <CommentNode key={c.id} comment={c} suggestionId={suggestionId} issueId={issueId} depth={0} />
        ))}
        {isError && <ErrorState what="comments" onRetry={refetch} />}
        {comments && !comments.length && <p className="muted text-sm">No comments yet.</p>}
      </div>
    </div>
  );
}

function CommentNode({
  comment, suggestionId, issueId, depth,
}: {
  comment: CommentWithReplies;
  suggestionId?: string;
  issueId?: string;
  depth: number;
}) {
  const { profile, isStaff } = useAuth();
  const [replying, setReplying] = useState(false);
  const toggleLike = useToggleCommentLike();
  const togglePin = useTogglePinComment();
  const deleteComment = useDeleteComment();
  const postComment = usePostComment({ suggestionId, issueId });
  const isOwnComment = profile?.id === comment.user_id;
  const isCommitteeAuthor = comment.author?.role && comment.author.role !== 'student';

  function handleDelete() {
    if (!confirm('Delete this comment? Any replies to it will be deleted too.')) return;
    deleteComment.mutate(comment.id);
  }

  return (
    <div className={depth === 0 ? '' : depth <= 3 ? 'border-l-2 border-ink-200 pl-3 dark:border-ink-800 md:pl-4' : ''}>
      <div className={`rounded-xl p-3 ${isCommitteeAuthor ? 'bg-primary-50 dark:bg-primary-400/10' : 'card'}`}>
        <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
          <Avatar name={comment.author?.name} className="h-6 w-6 text-xs" />
          <span className="font-medium">{comment.author?.name ?? 'Former student'}</span>
          {isCommitteeAuthor && (
            <span className="flex items-center gap-0.5 text-primary-600 dark:text-primary-200"><ShieldCheck className="h-3 w-3" /> Committee</span>
          )}
          {comment.is_pinned && <span className="flex items-center gap-0.5 text-warning-600 dark:text-warning-300"><Pin className="h-3 w-3" /> Pinned</span>}
          <span className="text-ink-400">{timeAgo(comment.created_at)}</span>
        </div>
        <p className="whitespace-pre-line break-words text-sm">{comment.content}</p>

        <div className="muted mt-1 -mb-1 flex flex-wrap items-center gap-x-4 text-xs font-medium">
          <button
            onClick={() => toggleLike.mutate({ commentId: comment.id, liked: !!comment.my_like })}
            aria-label={comment.my_like ? 'Unlike' : 'Like'}
            aria-pressed={!!comment.my_like}
            disabled={toggleLike.isPending}
            className={`flex min-h-9 items-center gap-1 hover:text-danger-600 ${comment.my_like ? 'text-danger-600' : ''}`}
          >
            <Heart className={`h-3.5 w-3.5 ${comment.my_like ? 'fill-danger-600' : ''}`} /> {comment.like_count || ''}
          </button>
          <button onClick={() => setReplying((r) => !r)} className="flex min-h-9 items-center gap-1 hover:text-primary-600">
            <MessageSquareReply className="h-3.5 w-3.5" /> Reply
          </button>
          {isStaff && (
            <button onClick={() => togglePin.mutate({ commentId: comment.id, pinned: !comment.is_pinned })} className="flex min-h-9 items-center gap-1 hover:text-warning-600">
              {comment.is_pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />} {comment.is_pinned ? 'Unpin' : 'Pin'}
            </button>
          )}
          {(isOwnComment || isStaff) && (
            <button onClick={handleDelete} className="flex min-h-9 items-center gap-1 hover:text-danger-600">
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          )}
        </div>

        {replying && (
          <div className="mt-3">
            <MentionInput
              placeholder={`Reply to ${comment.author?.name}…`}
              autoFocus
              submitLabel="Reply"
              onSubmit={async (content, mentionedUserIds) => {
                await postComment.mutateAsync({ content, parentCommentId: comment.id, mentionedUserIds });
                setReplying(false);
              }}
            />
          </div>
        )}
      </div>

      {comment.replies.length > 0 && (
        <div className="mt-3 space-y-3">
          {comment.replies.map((reply) => (
            <CommentNode key={reply.id} comment={reply} suggestionId={suggestionId} issueId={issueId} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}
