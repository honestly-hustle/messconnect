import { useState } from 'react';
import { ShieldCheck, Heart, MessageSquareReply, Pin, PinOff, Trash2 } from 'lucide-react';
import {
  useComments, usePostComment, useToggleCommentLike, useTogglePinComment, useDeleteComment,
  type CommentWithReplies, type CommentSort,
} from '@/hooks/useComments';
import { useAuth } from '@/contexts/AuthContext';
import MentionInput from '@/components/ui/MentionInput';

function countAll(comments: CommentWithReplies[]): number {
  return comments.reduce((sum, c) => sum + 1 + countAll(c.replies), 0);
}

export default function CommentThread({ suggestionId, issueId }: { suggestionId?: string; issueId?: string }) {
  const [sort, setSort] = useState<CommentSort>('newest');
  const { data: comments, isLoading } = useComments({ suggestionId, issueId }, sort);
  const postComment = usePostComment({ suggestionId, issueId });

  const total = comments ? countAll(comments) : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display font-semibold">Discussion {total ? `(${total})` : ''}</h3>
        <div className="flex gap-1 rounded-lg bg-slate-100 p-1 text-xs dark:bg-slate-800">
          <button onClick={() => setSort('newest')} className={`rounded-md px-2 py-1 font-medium ${sort === 'newest' ? 'bg-white shadow-softer dark:bg-slate-700' : 'text-slate-500'}`}>Newest</button>
          <button onClick={() => setSort('most_liked')} className={`rounded-md px-2 py-1 font-medium ${sort === 'most_liked' ? 'bg-white shadow-softer dark:bg-slate-700' : 'text-slate-500'}`}>Most Liked</button>
        </div>
      </div>

      <MentionInput
        placeholder="Add a comment… (@ to mention someone)"
        onSubmit={(content, mentionedUserIds) => postComment.mutateAsync({ content, mentionedUserIds })}
      />

      {isLoading && <div className="skeleton h-16 w-full" />}

      <div className="space-y-3">
        {comments?.map((c) => (
          <CommentNode key={c.id} comment={c} suggestionId={suggestionId} issueId={issueId} depth={0} />
        ))}
        {!isLoading && !comments?.length && <p className="text-sm text-slate-400">No comments yet — start the discussion.</p>}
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
  const { profile } = useAuth();
  const [replying, setReplying] = useState(false);
  const toggleLike = useToggleCommentLike();
  const togglePin = useTogglePinComment();
  const deleteComment = useDeleteComment();
  const postComment = usePostComment({ suggestionId, issueId });
  const isStaff = profile?.role === 'committee' || profile?.role === 'admin';
  const isOwnComment = profile?.id === comment.user_id;
  const isCommitteeAuthor = comment.author?.role && comment.author.role !== 'student';

  function handleDelete() {
    if (!confirm('Delete this comment? Any replies to it will be deleted too.')) return;
    deleteComment.mutate(comment.id);
  }

  return (
    <div className={depth > 0 ? 'ml-6 border-l-2 border-slate-100 pl-4 dark:border-slate-800' : ''}>
      <div className={`rounded-xl p-3 ${isCommitteeAuthor ? 'border border-primary-200 bg-primary-50 dark:border-primary-600/30 dark:bg-primary-600/10' : 'bg-slate-50 dark:bg-slate-800/60'}`}>
        <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
          <img src={comment.author?.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${comment.author?.name}`} className="h-5 w-5 rounded-full" />
          <span className="font-medium">{comment.author?.name}</span>
          {isCommitteeAuthor && (
            <span className="flex items-center gap-0.5 text-primary-600"><ShieldCheck className="h-3 w-3" /> Committee</span>
          )}
          {comment.is_pinned && <span className="flex items-center gap-0.5 text-warning-600"><Pin className="h-3 w-3" /> Pinned</span>}
          <span className="text-slate-400">· {new Date(comment.created_at).toLocaleDateString()}</span>
        </div>
        <p className="text-sm">{comment.content}</p>

        <div className="mt-2 flex items-center gap-4 text-xs text-slate-400">
          <button
            onClick={() => toggleLike.mutate({ commentId: comment.id, liked: !!comment.my_like })}
            className={`flex items-center gap-1 hover:text-danger-600 ${comment.my_like ? 'text-danger-600' : ''}`}
          >
            <Heart className={`h-3.5 w-3.5 ${comment.my_like ? 'fill-danger-600' : ''}`} /> {comment.like_count || ''}
          </button>
          <button onClick={() => setReplying((r) => !r)} className="flex items-center gap-1 hover:text-primary-600">
            <MessageSquareReply className="h-3.5 w-3.5" /> Reply
          </button>
          {isStaff && (
            <button onClick={() => togglePin.mutate({ commentId: comment.id, pinned: !comment.is_pinned })} className="flex items-center gap-1 hover:text-warning-600">
              {comment.is_pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />} {comment.is_pinned ? 'Unpin' : 'Pin'}
            </button>
          )}
          {(isOwnComment || isStaff) && (
            <button onClick={handleDelete} className="flex items-center gap-1 hover:text-danger-600">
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
