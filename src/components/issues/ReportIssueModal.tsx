import { useState, useRef, useEffect } from 'react';
import { X, Camera, Trash2, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useReportIssue, uploadIssuePhoto } from '@/hooks/useIssues';
import { useVendors, useVenues } from '@/hooks/useVendorsAndVenues';
import { useAuth } from '@/contexts/AuthContext';
import type { MealType } from '@/types';

const CATEGORIES = ['Hygiene', 'Taste', 'Quantity', 'Queues', 'Broken QR', 'Delay', 'Vendor/Staff', 'Other'];
const MEALS: MealType[] = ['breakfast', 'lunch', 'snacks', 'dinner'];

export default function ReportIssueModal({ onClose }: { onClose: () => void }) {
  const { session } = useAuth();
  const reportIssue = useReportIssue();
  const { data: vendors } = useVendors();
  const { data: venues } = useVenues();
  const [form, setForm] = useState({
    title: '', description: '', category: CATEGORIES[0],
    meal: null as MealType | null, vendor_id: '', venue_id: '',
  });
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Photos are only uploaded to storage on final submit — everything before
  // that (preview, remove, replace) is a purely local, no-network operation.
  // This is what makes "remove/replace before submitting" actually simple:
  // there's nothing to clean up server-side, because nothing's been sent yet.
  useEffect(() => {
    if (!file) { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setFile(e.target.files?.[0] ?? null);
  }

  function handleRemovePhoto() {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function handleReplacePhoto() {
    fileInputRef.current?.click();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      let photo_url: string | null = null;
      if (file && session) photo_url = await uploadIssuePhoto(file, session.user.id);
      await reportIssue.mutateAsync({
        ...form,
        location: '',
        photo_url,
        vendor_id: form.vendor_id || null,
        venue_id: form.venue_id || null,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-sm md:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.div className="card max-h-[90vh] w-full max-w-lg overflow-y-auto p-6 md:mx-4" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }} transition={{ type: 'spring', damping: 24, stiffness: 300 }}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Report an issue</h2>
            <button onClick={onClose} className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Title</label>
              <input required className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Category</label>
                <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Vendor (optional)</label>
                <select className="input" value={form.vendor_id} onChange={(e) => setForm({ ...form, vendor_id: e.target.value })}>
                  <option value="">Not vendor-specific</option>
                  {vendors?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Venue</label>
                <select className="input" value={form.venue_id} onChange={(e) => setForm({ ...form, venue_id: e.target.value })}>
                  <option value="">Not sure / general</option>
                  {venues?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Meal (optional)</label>
                <select className="input" value={form.meal ?? ''} onChange={(e) => setForm({ ...form, meal: (e.target.value || null) as MealType | null })}>
                  <option value="">—</option>
                  {MEALS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Description</label>
              <textarea className="input resize-none" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Photo (optional)</label>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />

              {!previewUrl && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center gap-2 rounded-xl border border-dashed border-slate-300 p-3 text-sm text-slate-500 dark:border-slate-700"
                >
                  <Camera className="h-4 w-4" /> Attach a photo
                </button>
              )}

              {previewUrl && (
                <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                  <img src={previewUrl} alt="Selected issue photo" className="max-h-56 w-full object-cover" />
                  <div className="absolute inset-x-0 bottom-0 flex justify-end gap-2 bg-gradient-to-t from-black/60 to-transparent p-2">
                    <button
                      type="button"
                      onClick={handleReplacePhoto}
                      className="flex items-center gap-1 rounded-lg bg-white/90 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-white"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Replace
                    </button>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="flex items-center gap-1 rounded-lg bg-white/90 px-2.5 py-1.5 text-xs font-medium text-danger-600 hover:bg-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting ? 'Submitting…' : 'Submit report'}
            </button>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
