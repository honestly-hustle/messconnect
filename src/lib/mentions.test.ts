import { describe, it, expect } from 'vitest';
import { extractMentionQuery, applyMention } from '@/lib/mentions';

describe('extractMentionQuery', () => {
  it('detects a bare @ at the end of text', () => {
    expect(extractMentionQuery('hey @')).toBe('');
  });

  it('detects a partial name after @', () => {
    expect(extractMentionQuery('hey @pri')).toBe('pri');
  });

  it('returns null when there is no trailing @mention', () => {
    expect(extractMentionQuery('hey there')).toBeNull();
  });

  it('returns null once the @mention is followed by a space (already completed)', () => {
    expect(extractMentionQuery('hey @priya doing great')).toBeNull();
  });

  it('only matches the trailing mention, not an earlier @ in the text', () => {
    expect(extractMentionQuery('email me@x.com then @jo')).toBe('jo');
  });
});

describe('applyMention', () => {
  it('replaces the trailing partial mention with the full name, space-stripped', () => {
    expect(applyMention('hey @pri', 'Priya Sharma')).toBe('hey @PriyaSharma ');
  });

  it('replaces a bare trailing @ with the picked name', () => {
    expect(applyMention('hey @', 'Jo')).toBe('hey @Jo ');
  });

  it('leaves the rest of the message untouched', () => {
    expect(applyMention('can someone check this @pr', 'Priya')).toBe('can someone check this @Priya ');
  });
});
