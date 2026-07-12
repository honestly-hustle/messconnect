import { useState } from 'react';
import { X, ArrowBigUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useCreateSuggestion, useDuplicateCheck } from '@/hooks/useSuggestions';
import { useVoteSuggestion } from '@/hooks/useSuggestions';
import { useVendors, useVenues } from '@/hooks/useVendorsAndVenues';
import type { SuggestionCategory } from '@/types';

const CATEGORIES: { value: SuggestionCategory; label: string }[] = [
  { value: 'food_breakfast', label: 'Breakfast' },
  { value: 'food_lunch', label: 'Lunch' },
  { value: 'food_dinner', label: 'Dinner' },
  { value: 'food_snacks', label: 'Snacks' },
  { value: 'facilities_cleanliness', label: 'Cleanliness' },
  { value: 'facilities_staff', label: 'Staff' },
  { value: 'facilities_infrastructure', label: 'Infrastructure' },
  { value: 'facilities_water', label: 'Water' },
  { value: 'other', label: 'Other' },
];

export default function NewSuggestionModal({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<SuggestionCategory>('other');
  const [vendorId, setVendorId] = useState('');
  const [venueId, setVenueId] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const { data: vendors } = useVendors();
  const { data: venues } = useVenues();
  const { data: duplicates } = useDuplicateCheck(title);
  const createSuggestion = useCreateSuggestion();
  const vote = useVoteSuggestion();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await createSuggestion.mutateAsync({ title, description, category, vendorId: vendorId || null, venueId: venueId || null, isAnonymous });
    onClose();
  }

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-sm md:items-center"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      >
        <motion.div
          className="card w-full max-w-lg p-6 md:mx-4"
          initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }}
          transition={{ type: 'spring', damping: 24, stiffness: 300 }}
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">New suggestion</h2>
            <button onClick={onClose} className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Title</label>
              <input
                required
                className="input"
                placeholder="e.g. Add Pav Bhaji every Sunday"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            {!!duplicates?.length && (
              <div className="rounded-xl border border-warning-200 bg-warning-50 p-3 dark:border-warning-600/30 dark:bg-warning-600/10">
                <p className="mb-2 text-xs font-medium text-warning-700 dark:text-warning-500">
                  Similar suggestions already exist — consider upvoting instead:
                </p>
                <ul className="space-y-1.5">
                  {duplicates.map((d) => (
                    <li key={d.id} className="flex items-center justify-between text-sm">
                      <Link to={`/suggestions/${d.id}`} onClick={onClose} className="hover:text-primary-600 hover:underline">
                        {d.title}
                      </Link>
                      <button
                        type="button"
                        onClick={() => vote.mutate({ suggestionId: d.id, vote: 'up' })}
                        className="flex items-center gap-1 text-xs font-medium text-primary-600"
                      >
                        <ArrowBigUp className="h-4 w-4" /> {d.upvote_count}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Category</label>
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value as SuggestionCategory)}>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Vendor (optional)</label>
                <select className="input" value={vendorId} onChange={(e) => setVendorId(e.target.value)}>
                  <option value="">Not vendor-specific</option>
                  {vendors?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Venue (optional)</label>
                <select className="input" value={venueId} onChange={(e) => setVenueId(e.target.value)}>
                  <option value="">All venues</option>
                  {venues?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Description (optional)</label>
              <textarea
                className="input resize-none"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
              Post anonymously
            </label>

            <button type="submit" disabled={createSuggestion.isPending} className="btn-primary w-full">
              {createSuggestion.isPending ? 'Posting…' : 'Post suggestion'}
            </button>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
