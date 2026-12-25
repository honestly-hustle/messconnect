import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useAdminAnnouncements, useCreateAnnouncement, useDeleteAnnouncement } from '@/hooks/useAdmin';
import { formatDateTime, formatDay } from '@/lib/format';
import { ErrorState, PageHeader, Skeletons } from '@/components/ui/Page';

const EMPTY = { title: '', body: '', is_highlighted: false, event_date: '', starts_at: '', ends_at: '' };

export default function AdminAnnouncementsPage() {
  const { data: announcements, isPending, isError, refetch } = useAdminAnnouncements();
  const create = useCreateAnnouncement();
  const remove = useDeleteAnnouncement();
  const [form, setForm] = useState(EMPTY);
  const set = (patch: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...patch }));
  const endsBeforeStart = !!form.ends_at && new Date(form.ends_at) <= (form.starts_at ? new Date(form.starts_at) : new Date());

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (endsBeforeStart) return;
    create.mutate(
      {
        title: form.title.trim(), body: form.body.trim(), is_highlighted: form.is_highlighted, event_date: form.event_date || null,
        starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : undefined,
        ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
      },
      { onSuccess: () => setForm(EMPTY) }
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader title="Announcements" hint="Shown at the top of everyone's home page. Everyone is notified straight away, unless you schedule it for later." />

      <form onSubmit={handleSubmit} className="card space-y-4 p-5">
        <div>
          <label htmlFor="a-title" className="label">Title</label>
          <input id="a-title" required maxLength={120} className="input" placeholder="e.g. Mess closed on Sunday" value={form.title} onChange={(e) => set({ title: e.target.value })} />
        </div>
        <div>
          <label htmlFor="a-body" className="label">Details</label>
          <textarea id="a-body" required maxLength={2000} className="input resize-none" rows={3} value={form.body} onChange={(e) => set({ body: e.target.value })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="a-event" className="label">Event date (optional)</label>
            <input id="a-event" type="date" className="input" value={form.event_date} onChange={(e) => set({ event_date: e.target.value })} />
          </div>
          <div>
            <label htmlFor="a-start" className="label">Show from (now if empty)</label>
            <input id="a-start" type="datetime-local" className="input" value={form.starts_at} onChange={(e) => set({ starts_at: e.target.value })} />
          </div>
          <div>
            <label htmlFor="a-end" className="label">Show until (optional)</label>
            <input id="a-end" type="datetime-local" className="input" aria-invalid={endsBeforeStart} value={form.ends_at} onChange={(e) => set({ ends_at: e.target.value })} />
          </div>
        </div>
        {endsBeforeStart && <p role="alert" className="text-sm text-danger-600 dark:text-danger-300">"Show until" must be later than the start.</p>}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-primary-600" checked={form.is_highlighted} onChange={(e) => set({ is_highlighted: e.target.checked })} /> Highlight it
        </label>
        <button type="submit" disabled={create.isPending} className="btn-primary">{create.isPending ? 'Publishing…' : 'Publish'}</button>
      </form>

      <section>
        <h2 className="mb-3 text-lg font-bold">Published</h2>
        {isPending && <Skeletons count={2} className="h-24" />}
        {isError && <ErrorState what="announcements" onRetry={refetch} />}
        {announcements && !announcements.length && <p className="muted text-sm">No announcements yet.</p>}
        <div className="space-y-3">
          {announcements?.map((a) => (
            <article key={a.id} className="card flex items-start gap-3 p-4">
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold">{a.title} {a.is_highlighted && <span className="badge ml-1 bg-warning-100 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300">Highlighted</span>}</h3>
                <p className="mt-1 whitespace-pre-line text-sm">{a.body}</p>
                <p className="muted mt-2 text-sm">
                  {[a.event_date && `Event ${formatDay(a.event_date)}`, `Shown from ${formatDateTime(a.starts_at)}${a.ends_at ? ` until ${formatDateTime(a.ends_at)}` : ''}`].filter(Boolean).join(' · ')}
                </p>
              </div>
              <button type="button" onClick={() => { if (confirm('Delete this announcement?')) remove.mutate(a.id); }} className="btn-icon hover:!text-danger-600" aria-label="Delete announcement"><Trash2 className="h-4 w-4" /></button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
