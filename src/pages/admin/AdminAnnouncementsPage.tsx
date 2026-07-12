import { useState } from 'react';
import { Megaphone, Calendar, Trash2 } from 'lucide-react';
import { useAdminAnnouncements, useCreateAnnouncement, useDeleteAnnouncement } from '@/hooks/useAdmin';

export default function AdminAnnouncementsPage() {
  const { data: announcements, isLoading } = useAdminAnnouncements();
  const createAnnouncement = useCreateAnnouncement();
  const deleteAnnouncement = useDeleteAnnouncement();
  const [form, setForm] = useState({
    title: '', body: '', is_highlighted: false,
    event_date: '', starts_at: '', ends_at: '',
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await createAnnouncement.mutateAsync({
      title: form.title,
      body: form.body,
      is_highlighted: form.is_highlighted,
      event_date: form.event_date || null,
      starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : undefined,
      ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
    });
    setForm({ title: '', body: '', is_highlighted: false, event_date: '', starts_at: '', ends_at: '' });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Announcements</h1>
        <p className="text-sm text-slate-500">Publishing sends a realtime notification to every student.</p>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-3 p-5">
        <input required className="input" placeholder="Title (e.g. Mess closed Sunday)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <textarea required className="input resize-none" rows={3} placeholder="Details" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Event date (optional — when the announced thing actually happens)</label>
          <input type="date" className="input" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Show from (defaults to now)</label>
            <input type="datetime-local" className="input" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Show until (optional)</label>
            <input type="datetime-local" className="input" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.is_highlighted} onChange={(e) => setForm({ ...form, is_highlighted: e.target.checked })} />
          Highlight this announcement
        </label>
        <button type="submit" disabled={createAnnouncement.isPending} className="btn-primary">
          {createAnnouncement.isPending ? 'Publishing…' : 'Publish announcement'}
        </button>
      </form>

      {isLoading && <div className="skeleton h-24 w-full" />}
      <div className="space-y-3">
        {announcements?.map((a) => (
          <div key={a.id} className={`card p-4 ${a.is_highlighted ? 'border-warning-300 bg-warning-50 dark:bg-warning-600/10' : ''}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-primary-600" />
                <h3 className="font-display font-semibold">{a.title}</h3>
              </div>
              <button
                onClick={() => { if (confirm('Delete this announcement?')) deleteAnnouncement.mutate(a.id); }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-danger-50 hover:text-danger-600 dark:hover:bg-danger-600/10"
                title="Delete announcement"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-sm text-slate-500">{a.body}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
              {a.event_date && (
                <span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> Event: {new Date(a.event_date).toLocaleDateString()}</span>
              )}
              <span>Shown from {new Date(a.starts_at).toLocaleString()}{a.ends_at ? ` to ${new Date(a.ends_at).toLocaleString()}` : ' onward'}</span>
              <span>· Posted {new Date(a.created_at).toLocaleString()}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
