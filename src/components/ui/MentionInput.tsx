import { useState, useRef } from 'react';
import { Send } from 'lucide-react';
import Avatar from '@/components/ui/Avatar';
import { useMentionSearch } from '@/hooks/useComments';
import { extractMentionQuery, applyMention } from '@/lib/mentions';

interface Mentioned { id: string; name: string }

export default function MentionInput({
  placeholder, onSubmit, autoFocus, submitLabel,
}: {
  placeholder: string;
  onSubmit: (content: string, mentionedUserIds: string[]) => Promise<unknown> | void;
  autoFocus?: boolean;
  submitLabel?: string;
}) {
  const [text, setText] = useState('');
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentioned, setMentioned] = useState<Mentioned[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { data: matches } = useMentionSearch(mentionQuery ?? '');

  function handleChange(value: string) {
    setText(value);
    setMentionQuery(extractMentionQuery(value));
  }

  function pickMention(user: { id: string; name: string }) {
    setText((t) => applyMention(t, user.name));
    setMentioned((m) => [...m, { id: user.id, name: user.name }]);
    setMentionQuery(null);
    inputRef.current?.focus();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setSubmitting(true);
    try {
      // Skip people whose @name was deleted again before posting.
      const stillThere = mentioned.filter((m) => text.includes(`@${m.name.replace(/\s+/g, '')}`));
      await onSubmit(text.trim(), [...new Set(stillThere.map((m) => m.id))]);
      setText('');
      setMentioned([]);
    } catch {
      // The mutation already showed why. Keep the text so it can be sent again.
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="relative flex gap-2">
      <input
        ref={inputRef}
        autoFocus={autoFocus}
        className="input"
        placeholder={placeholder}
        aria-label={placeholder}
        maxLength={1000}
        value={text}
        onChange={(e) => handleChange(e.target.value)}
      />
      <button type="submit" className="btn-primary px-3" disabled={submitting || !text.trim()} aria-label={submitLabel ?? 'Post comment'}>
        {submitLabel ? <span className="text-sm">{submitLabel}</span> : <Send className="h-4 w-4" />}
      </button>

      {mentionQuery !== null && !!matches?.length && (
        <div className="card absolute left-0 top-full z-20 mt-1 w-64 overflow-hidden p-1 shadow-lift">
          {matches.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => pickMention(u)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-ink-100 dark:hover:bg-ink-800"
            >
              <Avatar name={u.name} className="h-6 w-6 text-xs" />
              {u.name}
            </button>
          ))}
        </div>
      )}
    </form>
  );
}
