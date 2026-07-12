import { describe, it, expect } from 'vitest';
import { buildTree } from '@/hooks/useComments';
import type { Comment } from '@/types';

function makeComment(overrides: Partial<Comment>): Comment {
  return {
    id: 'c1',
    suggestion_id: 's1',
    issue_id: null,
    parent_comment_id: null,
    user_id: 'u1',
    content: 'hello',
    is_pinned: false,
    like_count: 0,
    created_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('buildTree', () => {
  it('puts comments with no parent at the root', () => {
    const flat = [makeComment({ id: 'a' }), makeComment({ id: 'b' })];
    const tree = buildTree(flat, new Set());
    expect(tree).toHaveLength(2);
    expect(tree.map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('nests a reply under its parent', () => {
    const flat = [
      makeComment({ id: 'a' }),
      makeComment({ id: 'b', parent_comment_id: 'a' }),
    ];
    const tree = buildTree(flat, new Set());
    expect(tree).toHaveLength(1);
    expect(tree[0].id).toBe('a');
    expect(tree[0].replies).toHaveLength(1);
    expect(tree[0].replies[0].id).toBe('b');
  });

  it('supports multiple levels of nesting', () => {
    const flat = [
      makeComment({ id: 'a' }),
      makeComment({ id: 'b', parent_comment_id: 'a' }),
      makeComment({ id: 'c', parent_comment_id: 'b' }),
    ];
    const tree = buildTree(flat, new Set());
    expect(tree[0].replies[0].replies[0].id).toBe('c');
  });

  it('treats a reply whose parent is missing from the set as a root (orphaned reply)', () => {
    const flat = [makeComment({ id: 'b', parent_comment_id: 'missing-parent' })];
    const tree = buildTree(flat, new Set());
    expect(tree).toHaveLength(1);
    expect(tree[0].id).toBe('b');
  });

  it('marks my_like true only for comments in the liked set', () => {
    const flat = [makeComment({ id: 'a' }), makeComment({ id: 'b' })];
    const tree = buildTree(flat, new Set(['b']));
    expect(tree.find((c) => c.id === 'a')?.my_like).toBe(false);
    expect(tree.find((c) => c.id === 'b')?.my_like).toBe(true);
  });

  it('initializes every node with an empty replies array', () => {
    const flat = [makeComment({ id: 'a' })];
    const tree = buildTree(flat, new Set());
    expect(tree[0].replies).toEqual([]);
  });
});
