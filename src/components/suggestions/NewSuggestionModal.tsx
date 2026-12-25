import { useState } from 'react';
import { ArrowBigUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCreateSuggestion, useDuplicateCheck } from '@/hooks/useSuggestions';
import { CATEGORIES } from '@/lib/labels';
import Modal from '@/components/ui/Modal';
import TagFields from '@/components/ui/TagFields';
import type { SuggestionCategory } from '@/types';

export default function NewSuggestionModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({
    title: '', description: '', category: '' as SuggestionCategory | '', vendorId: '', venueId: '', isAnonymous: false,
  });
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const { data: similar } = useDuplicateCheck(form.title);
  const create = useCreateSuggestion();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    create.mutate(
      { ...form, category: form.category as SuggestionCategory, vendorId: form.vendorId || null, venueId: form.venueId || null },
      { onSuccess: onClose }
    );
  }

  return (
    <Modal title="Suggest something" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="s-title" className="label">Your suggestion</label>
          <input id="s-title" required minLength={3} maxLength={120} autoFocus className="input" placeholder="e.g. Pav bhaji every Sunday" value={form.title} onChange={(e) => set({ title: e.target.value })} />
        </div>

        {!!similar?.length && form.title.trim().length > 3 && (
          <div className="rounded-xl bg-warning-50 p-3 dark:bg-warning-500/15">
            <p className="text-sm font-medium">Already on the board? Your vote there counts for more.</p>
            <ul className="mt-1">
              {similar.map((d) => (
                <li key={d.id}>
                  <Link to={`/suggestions/${d.id}`} onClick={onClose} className="flex min-h-9 items-center justify-between gap-3 text-sm hover:underline">
                    <span className="truncate">{d.title}</span>
                    <span className="flex shrink-0 items-center gap-0.5 font-semibold"><ArrowBigUp className="h-4 w-4" />{d.upvote_count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <label htmlFor="s-category" className="label">About</label>
          <select id="s-category" required className="input" value={form.category} onChange={(e) => set({ category: e.target.value as SuggestionCategory })}>
            <option value="" disabled>Choose a topic</option>
            {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="s-description" className="label">Details (optional)</label>
          <textarea id="s-description" className="input resize-none" rows={3} maxLength={2000} value={form.description} onChange={(e) => set({ description: e.target.value })} />
        </div>

        <TagFields venueId={form.venueId} vendorId={form.vendorId} onVenue={(venueId) => set({ venueId })} onVendor={(vendorId) => set({ vendorId })} />

        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-5 w-5 accent-primary-600" checked={form.isAnonymous} onChange={(e) => set({ isAnonymous: e.target.checked })} />
          <span>
            <span className="font-medium">Hide my name</span>
            <span className="muted block">Students won't see who posted this. The committee still can.</span>
          </span>
        </label>

        <button type="submit" disabled={create.isPending} className="btn-primary w-full">{create.isPending ? 'Posting…' : 'Post suggestion'}</button>
      </form>
    </Modal>
  );
}
