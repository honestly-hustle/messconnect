import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Search, Sparkles, Trash2, X } from 'lucide-react';
import { useAdminMenuItems, useCreateMenuItem, useDeleteMenuDays, useDeleteMenuItem, useSaveMenu, useAdminMenuDays } from '@/hooks/useAdmin';
import { MEALS, mealLabel } from '@/hooks/useMeals';
import { useVenues } from '@/hooks/useVendorsAndVenues';
import { formatDay, localDate } from '@/lib/format';
import { ErrorState, PageHeader, Segmented } from '@/components/ui/Page';
import type { MealType, MenuDay } from '@/types';

export default function AdminMenuPage() {
  const { data: items } = useAdminMenuItems();
  const { data: venues } = useVenues();
  const createItem = useCreateMenuItem();
  const deleteItem = useDeleteMenuItem();
  const saveMenu = useSaveMenu();
  const deleteDays = useDeleteMenuDays();
  const today = localDate();
  const { data: upcoming, isError, refetch } = useAdminMenuDays(today);

  const [dish, setDish] = useState({ name: '', description: '', is_special: false });
  const [filter, setFilter] = useState('');
  const [plan, setPlan] = useState({ date: today, meal: 'breakfast' as MealType, itemIds: [] as string[], isFestival: false });
  // null = "all venues", the usual case, which also covers venues added later.
  const [pickedVenues, setPickedVenues] = useState<string[] | null>(null);
  const venueIds = pickedVenues ?? venues?.map((v) => v.id) ?? [];

  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const shown = items?.filter((i) => i.name.toLowerCase().includes(filter.trim().toLowerCase()));

  // Identical menus at several venues read as one entry.
  const groups = new Map<string, MenuDay[]>();
  upcoming?.forEach((d) => {
    const key = [d.menu_date, d.meal, d.is_festival, ...(d.items ?? []).map((i) => i.id).sort()].join('|');
    groups.set(key, [...(groups.get(key) ?? []), d]);
  });

  function edit(days: MenuDay[]) {
    setPlan({ date: days[0].menu_date, meal: days[0].meal, itemIds: (days[0].items ?? []).map((i) => i.id), isFestival: days[0].is_festival });
    setPickedVenues(days.flatMap((d) => d.venue_id ?? []));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="space-y-8">
      <PageHeader title="Menu" hint="Pick a day, a meal and the dishes. Saving again replaces that meal's menu." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="card space-y-4 p-5">
          <div className="flex flex-wrap gap-3">
            <input type="date" aria-label="Date" className="input w-auto" min={today} value={plan.date} onChange={(e) => e.target.value && setPlan({ ...plan, date: e.target.value })} />
            <Segmented label="Meal" value={plan.meal} options={MEALS.map((m) => ({ value: m.key, label: m.label }))} onChange={(meal) => setPlan({ ...plan, meal })} />
          </div>

          <div>
            <p className="label">Dishes{plan.itemIds.length > 0 && ` (${plan.itemIds.length} picked)`}</p>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {plan.itemIds.map((id) => (
                <button key={id} type="button" onClick={() => setPlan({ ...plan, itemIds: toggle(plan.itemIds, id) })} className="badge min-h-8 bg-primary-600 px-2.5 text-white" aria-label={`Remove ${items?.find((i) => i.id === id)?.name}`}>
                  {items?.find((i) => i.id === id)?.name} <X className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input type="search" className="input pl-10" placeholder="Find a dish" aria-label="Find a dish" value={filter} onChange={(e) => setFilter(e.target.value)} />
            </div>
            <div className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-ink-200 p-1 dark:border-ink-700">
              {shown?.map((i) => (
                <label key={i.id} className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2.5 text-sm hover:bg-ink-100 dark:hover:bg-ink-800">
                  <input type="checkbox" className="h-4 w-4 accent-primary-600" checked={plan.itemIds.includes(i.id)} onChange={() => setPlan({ ...plan, itemIds: toggle(plan.itemIds, i.id) })} />
                  <span className="flex-1">{i.name}</span>
                  {i.is_special && <Sparkles className="h-4 w-4 text-warning-500" aria-label="Special dish" />}
                  <button type="button" aria-label={`Delete ${i.name} from the dish list`} className="rounded-lg p-1.5 text-ink-400 hover:text-danger-600"
                    onClick={(e) => { e.preventDefault(); if (confirm(`Delete "${i.name}"? It also disappears from past and planned menus.`)) { deleteItem.mutate(i.id); setPlan((p) => ({ ...p, itemIds: p.itemIds.filter((x) => x !== i.id) })); } }}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </label>
              ))}
              {shown && !shown.length && <p className="muted p-3 text-sm">{items?.length ? 'No dish with that name. Add it on this page.' : 'Add your first dish on this page.'}</p>}
            </div>
          </div>

          <fieldset>
            <legend className="label">Served at</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-1">
              {venues?.map((v) => (
                <label key={v.id} className="flex min-h-9 items-center gap-2 text-sm">
                  <input type="checkbox" className="h-4 w-4 accent-primary-600" checked={venueIds.includes(v.id)} onChange={() => setPickedVenues(toggle(venueIds, v.id))} /> {v.name}
                </label>
              ))}
              {venues && !venues.length && <p className="muted text-sm">Add a venue in <Link to="/admin/settings" className="link">Settings</Link> first.</p>}
            </div>
          </fieldset>

          <label className="flex min-h-9 items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-primary-600" checked={plan.isFestival} onChange={(e) => setPlan({ ...plan, isFestival: e.target.checked })} /> Mark as a special menu
          </label>

          <button
            type="button" className="btn-primary w-full"
            disabled={saveMenu.isPending || !venueIds.length || !plan.itemIds.length}
            onClick={() => saveMenu.mutate({ ...plan, venueIds }, { onSuccess: () => setPlan((p) => ({ ...p, itemIds: [], isFestival: false })) })}
          >
            {saveMenu.isPending ? 'Saving…' : `Save ${mealLabel(plan.meal).toLowerCase()} for ${formatDay(plan.date)}`}
          </button>
        </section>

        <form
          className="card h-fit space-y-4 p-5"
          onSubmit={(e) => { e.preventDefault(); createItem.mutate({ ...dish, name: dish.name.trim() }, { onSuccess: () => setDish({ name: '', description: '', is_special: false }) }); }}
        >
          <h2 className="text-lg font-bold">Add a dish</h2>
          <div>
            <label htmlFor="d-name" className="label">Name</label>
            <input id="d-name" required maxLength={80} className="input" value={dish.name} onChange={(e) => setDish({ ...dish, name: e.target.value })} />
          </div>
          <div>
            <label htmlFor="d-desc" className="label">Description (optional)</label>
            <input id="d-desc" maxLength={160} className="input" value={dish.description} onChange={(e) => setDish({ ...dish, description: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-primary-600" checked={dish.is_special} onChange={(e) => setDish({ ...dish, is_special: e.target.checked })} /> Special dish
          </label>
          <button type="submit" disabled={createItem.isPending} className="btn-secondary w-full"><Plus className="h-4 w-4" /> Add dish</button>
        </form>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-bold">Planned</h2>
        {isError && <ErrorState what="the planned menus" onRetry={refetch} />}
        {upcoming && !upcoming.length && <p className="muted text-sm">Nothing planned from today on.</p>}
        {groups.size > 0 && (
          <ul className="card divide-y divide-ink-100 dark:divide-ink-800">
            {[...groups.values()].map((days) => (
              <li key={days[0].id} className="flex items-center gap-2 p-4 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{formatDay(days[0].menu_date)}, {mealLabel(days[0].meal).toLowerCase()}</p>
                  <p>{days[0].items?.map((i) => i.name).join(', ') || 'No dishes'}</p>
                  <p className="muted">{days.map((d) => d.venue?.name ?? 'No venue').join(', ')}</p>
                </div>
                <button type="button" className="btn-icon" aria-label="Edit menu" onClick={() => edit(days)}><Pencil className="h-4 w-4" /></button>
                <button type="button" className="btn-icon hover:!text-danger-600" aria-label="Delete menu" onClick={() => { if (confirm('Delete this menu? Ratings given to it are deleted too.')) deleteDays.mutate(days.map((d) => d.id)); }}><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
