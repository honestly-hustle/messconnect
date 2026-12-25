import { Bookmark, Share2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useBookmarks, useToggleBookmark } from '@/hooks/useSuggestions';
import type { Suggestion } from '@/types';

export default function SuggestionActions({ suggestion }: { suggestion: Suggestion }) {
  const { data: bookmarks } = useBookmarks();
  const toggle = useToggleBookmark();
  const saved = !!bookmarks?.includes(suggestion.id);

  async function share() {
    const url = `${window.location.origin}/suggestions/${suggestion.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: suggestion.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success('Link copied');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast.error('Could not share the link');
    }
  }

  return (
    <div className="flex">
      <button type="button" className="btn-icon" disabled={!bookmarks || toggle.isPending} aria-pressed={saved} aria-label={saved ? 'Remove from saved' : 'Save'} onClick={() => toggle.mutate({ id: suggestion.id, saved })}>
        <Bookmark className={`h-4 w-4 ${saved ? 'fill-primary-600 text-primary-600 dark:fill-primary-300 dark:text-primary-300' : ''}`} />
      </button>
      <button type="button" className="btn-icon" aria-label="Share" onClick={share}><Share2 className="h-4 w-4" /></button>
    </div>
  );
}
