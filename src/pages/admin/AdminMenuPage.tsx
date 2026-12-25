import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ExternalLink, FileUp, Trash2 } from 'lucide-react';
import { MENU_FILE_ACCEPT, menuDownloadUrl, menuFileKind, menuFileUrl, useDeleteWeekMenu, usePublishWeekMenu, useWeekMenus } from '@/hooks/useWeekMenu';
import { useVenues } from '@/hooks/useVendorsAndVenues';
import { formatWeek, weekStart } from '@/lib/format';
import { ErrorState, PageHeader } from '@/components/ui/Page';
import type { WeekMenu } from '@/types';

const WEEKS = [0, 1, 2, 3];
const weekName = (i: number) => ['This week', 'Next week'][i] ?? `In ${i} weeks`;

export default function AdminMenuPage() {
  const { data: venues } = useVenues();
  const { data: menus, isError, refetch } = useWeekMenus();
  const publish = usePublishWeekMenu();
  const remove = useDeleteWeekMenu();
  const input = useRef<HTMLInputElement>(null);

  const [week, setWeek] = useState(weekStart());
  const [files, setFiles] = useState<File[]>([]);
  // null = "all venues", the usual case, which also covers venues added later.
  const [pickedVenues, setPickedVenues] = useState<string[] | null>(null);
  const venueIds = pickedVenues ?? venues?.map((v) => v.id) ?? [];
  const isWord = files.length === 1 && /\.docx?$/i.test(files[0].name);
  const replacing = menus?.some((m) => m.week_start === week && venueIds.includes(m.venue_id));

  // The same upload at several venues reads as one entry.
  const groups = new Map<string, WeekMenu[]>();
  menus?.forEach((m) => {
    const key = `${m.week_start}|${m.file_path}`;
    groups.set(key, [...(groups.get(key) ?? []), m]);
  });

  function pick(list: FileList | null) {
    const chosen = [...(list ?? [])];
    if (!chosen.length) return;
    try { menuFileKind(chosen); setFiles(chosen); } catch (e) { toast.error((e as Error).message); }
  }

  return (
    <div className="space-y-8">
      <PageHeader title="Menu" hint="Upload one file for the whole week. Students see it on their home page." />

      <form
        className="card max-w-2xl space-y-5 p-5"
        onSubmit={(e) => { e.preventDefault(); publish.mutate({ week, files, venueIds }, { onSuccess: () => setFiles([]) }); }}
      >
        <div>
          <label htmlFor="m-week" className="label">Week</label>
          <select id="m-week" className="input" value={week} onChange={(e) => setWeek(e.target.value)}>
            {WEEKS.map((i) => <option key={i} value={weekStart(i)}>{weekName(i)}, {formatWeek(weekStart(i))}</option>)}
          </select>
        </div>

        <div>
          <p className="label">Menu file</p>
          <input ref={input} type="file" multiple accept={MENU_FILE_ACCEPT} className="hidden" aria-label="Menu file" tabIndex={-1} onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
          <button
            type="button" onClick={() => input.current?.click()}
            className="flex w-full items-center gap-4 rounded-2xl border border-dashed border-ink-300 p-5 text-left hover:border-primary-400 dark:border-ink-700"
          >
            <FileUp className="h-7 w-7 shrink-0 text-primary-600 dark:text-primary-300" />
            <span className="min-w-0">
              <span className="block break-words font-semibold">{files.length ? files.map((f) => f.name).join(', ') : 'Choose a file'}</span>
              <span className="muted block text-sm">{files.length ? 'Tap to choose a different one' : 'PDF, photo or Word, up to 15 MB. You can pick several photos.'}</span>
            </span>
          </button>
          {isWord && <p className="mt-2 text-sm">Students will have to open Word files in another app. Save it as a PDF to show the menu right on the home page.</p>}
        </div>

        <fieldset>
          <legend className="label">Served at</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {venues?.map((v) => (
              <label key={v.id} className="flex min-h-9 items-center gap-2 text-sm">
                <input
                  type="checkbox" className="h-4 w-4 accent-primary-600" checked={venueIds.includes(v.id)}
                  onChange={() => setPickedVenues(venueIds.includes(v.id) ? venueIds.filter((x) => x !== v.id) : [...venueIds, v.id])}
                /> {v.name}
              </label>
            ))}
            {venues && !venues.length && <p className="muted text-sm">Add a venue in <Link to="/admin/settings" className="link">Settings</Link> first.</p>}
          </div>
        </fieldset>

        <button type="submit" className="btn-primary w-full" disabled={publish.isPending || !files.length || !venueIds.length}>
          {publish.isPending ? 'Uploading…' : replacing ? 'Replace the menu' : 'Publish the menu'}
        </button>
      </form>

      <section>
        <h2 className="mb-3 text-lg font-bold">Published</h2>
        {isError && <ErrorState what="the published menus" onRetry={refetch} />}
        {menus && !menus.length && <p className="muted text-sm">No menu for this week or later.</p>}
        {groups.size > 0 && (
          <ul className="card divide-y divide-ink-100 dark:divide-ink-800">
            {[...groups.values()].map((g) => (
              <li key={g[0].id} className="flex items-center gap-2 p-4 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{formatWeek(g[0].week_start)}</p>
                  <p className="break-words">{g[0].file_name}</p>
                  <p className="muted">{g.map((m) => m.venue?.name).filter(Boolean).join(', ')}</p>
                </div>
                <a className="btn-icon" aria-label="Open menu" target="_blank" rel="noreferrer" href={g[0].pages.length ? menuFileUrl(g[0].file_path) : menuDownloadUrl(g[0])}><ExternalLink className="h-4 w-4" /></a>
                <button
                  type="button" className="btn-icon hover:!text-danger-600" aria-label="Remove menu" disabled={remove.isPending}
                  onClick={() => { if (confirm(`Remove the menu for ${formatWeek(g[0].week_start)}?`)) remove.mutate(g.map((m) => m.id)); }}
                ><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
