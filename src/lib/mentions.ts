/** Detects an in-progress `@mention` at the cursor/end of text, e.g. "hey @jo" → "jo". */
export function extractMentionQuery(text: string): string | null {
  const match = text.match(/@(\w*)$/);
  return match ? match[1] : null;
}

/** Replaces the trailing `@partial` with the picked user's name (spaces stripped, since
 * a mention needs to be a single unbroken token to be re-parseable later). */
export function applyMention(text: string, userName: string): string {
  return text.replace(/@(\w*)$/, `@${userName.replace(/\s+/g, '')} `);
}
