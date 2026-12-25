import { useEffect, useRef, useState } from 'react';
import { Camera, Trash2, RefreshCw } from 'lucide-react';
import { useReportIssue } from '@/hooks/useIssues';
import { MEALS } from '@/hooks/useMeals';
import Modal from '@/components/ui/Modal';
import TagFields from '@/components/ui/TagFields';
import type { MealType } from '@/types';

const CATEGORIES = ['Hygiene', 'Taste', 'Quantity', 'Queues', 'Delay', 'Vendor/Staff', 'Broken QR', 'Other'];

export default function ReportIssueModal({ onClose }: { onClose: () => void }) {
  const report = useReportIssue();
  const [form, setForm] = useState({ title: '', description: '', category: '', meal: '' as MealType | '', vendor_id: '', venue_id: '' });
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // The photo stays on the device until the report is submitted.
  useEffect(() => {
    if (!photo) { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(photo);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    report.mutate(
      { ...form, meal: form.meal || null, vendor_id: form.vendor_id || null, venue_id: form.venue_id || null, photo },
      { onSuccess: onClose }
    );
  }

  const pickPhoto = () => fileInput.current?.click();

  return (
    <Modal title="Report an issue" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="i-title" className="label">What's wrong?</label>
          <input id="i-title" required minLength={3} maxLength={120} autoFocus className="input" placeholder="e.g. No drinking water at dinner" value={form.title} onChange={(e) => set({ title: e.target.value })} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="i-category" className="label">Type</label>
            <select id="i-category" required className="input" value={form.category} onChange={(e) => set({ category: e.target.value })}>
              <option value="" disabled>Choose</option>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="i-meal" className="label">Meal</label>
            <select id="i-meal" className="input" value={form.meal} onChange={(e) => set({ meal: e.target.value as MealType | '' })}>
              <option value="">Any</option>
              {MEALS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
            </select>
          </div>
        </div>

        <TagFields venueId={form.venue_id} vendorId={form.vendor_id} onVenue={(venue_id) => set({ venue_id })} onVendor={(vendor_id) => set({ vendor_id })} />

        <div>
          <label htmlFor="i-description" className="label">Details (optional)</label>
          <textarea id="i-description" className="input resize-none" rows={3} maxLength={2000} value={form.description} onChange={(e) => set({ description: e.target.value })} />
        </div>

        <input
          ref={fileInput} type="file" accept="image/*" className="hidden" aria-label="Photo" tabIndex={-1}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) setPhoto(f); e.target.value = ''; }}
        />
        {previewUrl ? (
          <div className="overflow-hidden rounded-xl border border-ink-200 dark:border-ink-700">
            <img src={previewUrl} alt="Your photo" className="max-h-56 w-full object-cover" />
            <div className="flex">
              <button type="button" onClick={pickPhoto} className="flex min-h-11 flex-1 items-center justify-center gap-2 text-sm font-medium hover:bg-ink-100 dark:hover:bg-ink-800"><RefreshCw className="h-4 w-4" /> Replace</button>
              <button type="button" onClick={() => setPhoto(null)} className="flex min-h-11 flex-1 items-center justify-center gap-2 text-sm font-medium text-danger-600 hover:bg-danger-50 dark:text-danger-300 dark:hover:bg-danger-500/15"><Trash2 className="h-4 w-4" /> Remove</button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={pickPhoto} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-ink-300 text-sm font-medium text-ink-600 hover:border-primary-400 dark:border-ink-700 dark:text-ink-300">
            <Camera className="h-5 w-5" /> Add a photo (optional)
          </button>
        )}

        <button type="submit" disabled={report.isPending} className="btn-primary w-full">{report.isPending ? 'Submitting…' : 'Submit report'}</button>
        <p className="muted text-xs">Every student can see the report. Only the committee can see that you sent it.</p>
      </form>
    </Modal>
  );
}
