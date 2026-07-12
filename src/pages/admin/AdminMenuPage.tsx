import { useState } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import { useAdminMenuItems, useCreateMenuItem, useCreateMenuDay, useAdminMenuDays } from '@/hooks/useAdmin';
import { useVenues } from '@/hooks/useVendorsAndVenues';
import type { MealType } from '@/types';

const MEALS: MealType[] = ['breakfast', 'lunch', 'snacks', 'dinner'];

export default function AdminMenuPage() {
  const { data: items } = useAdminMenuItems();
  const { data: venues } = useVenues();
  const createItem = useCreateMenuItem();
  const createMenuDay = useCreateMenuDay();
  const today = new Date().toISOString().slice(0, 10);
  const { data: upcomingDays } = useAdminMenuDays(today);

  const [newDish, setNewDish] = useState({ name: '', description: '', is_special: false });
  const [planner, setPlanner] = useState({ date: today, meal: 'lunch' as MealType, itemIds: [] as string[], isFestival: false, venueIds: [] as string[] });

  const allVenueIds = venues?.map((v) => v.id) ?? [];
  const allVenuesSelected = allVenueIds.length > 0 && allVenueIds.every((id) => planner.venueIds.includes(id));

  function toggleAllVenues(checked: boolean) {
    setPlanner({ ...planner, venueIds: checked ? allVenueIds : [] });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Menu Management</h1>
        <p className="text-sm text-slate-500">Add dishes to your catalog, then assign them to a day and meal slot.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-3 font-display font-semibold">Add a dish</h2>
          <form
            className="space-y-3"
            onSubmit={(e) => { e.preventDefault(); createItem.mutate(newDish); setNewDish({ name: '', description: '', is_special: false }); }}
          >
            <input required className="input" placeholder="Dish name" value={newDish.name} onChange={(e) => setNewDish({ ...newDish, name: e.target.value })} />
            <textarea className="input resize-none" rows={2} placeholder="Description (optional)" value={newDish.description} onChange={(e) => setNewDish({ ...newDish, description: e.target.value })} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={newDish.is_special} onChange={(e) => setNewDish({ ...newDish, is_special: e.target.checked })} />
              Mark as a special / festival dish
            </label>
            <button type="submit" className="btn-primary"><Plus className="h-4 w-4" /> Add dish</button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2">
            {items?.map((i) => (
              <span key={i.id} className="badge bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {i.is_special && <Sparkles className="h-3 w-3 text-warning-500" />} {i.name}
              </span>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-3 font-display font-semibold">Plan a menu day</h2>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <input type="date" className="input" value={planner.date} onChange={(e) => setPlanner({ ...planner, date: e.target.value })} />
              <select className="input" value={planner.meal} onChange={(e) => setPlanner({ ...planner, meal: e.target.value as MealType })}>
                {MEALS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-slate-100 p-2 dark:border-slate-800">
              {items?.map((i) => (
                <label key={i.id} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <input
                    type="checkbox"
                    checked={planner.itemIds.includes(i.id)}
                    onChange={(e) =>
                      setPlanner({ ...planner, itemIds: e.target.checked ? [...planner.itemIds, i.id] : planner.itemIds.filter((id) => id !== i.id) })
                    }
                  />
                  {i.name}
                </label>
              ))}
              {!items?.length && <p className="p-2 text-xs text-slate-400">Add a dish first.</p>}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={planner.isFestival} onChange={(e) => setPlanner({ ...planner, isFestival: e.target.checked })} />
              Festival / special meal
            </label>

            <div>
              <label className="mb-1 flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Venues (same menu served at each)</span>
                <label className="flex items-center gap-1 font-normal">
                  <input type="checkbox" checked={allVenuesSelected} onChange={(e) => toggleAllVenues(e.target.checked)} />
                  All venues
                </label>
              </label>
              <div className="space-y-1 rounded-xl border border-slate-100 p-2 dark:border-slate-800">
                {venues?.map((v) => (
                  <label key={v.id} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <input
                      type="checkbox"
                      checked={planner.venueIds.includes(v.id)}
                      onChange={(e) =>
                        setPlanner({ ...planner, venueIds: e.target.checked ? [...planner.venueIds, v.id] : planner.venueIds.filter((id) => id !== v.id) })
                      }
                    />
                    {v.name}
                  </label>
                ))}
                {!venues?.length && <p className="p-2 text-xs text-slate-400">Add a venue first under Admin → Settings.</p>}
              </div>
            </div>

            <button
              className="btn-primary w-full"
              onClick={() => createMenuDay.mutate({ date: planner.date, meal: planner.meal, itemIds: planner.itemIds, isFestival: planner.isFestival, venueIds: planner.venueIds })}
              disabled={createMenuDay.isPending || !planner.venueIds.length}
            >
              {createMenuDay.isPending ? 'Saving…' : `Save menu day${planner.venueIds.length > 1 ? ` (${planner.venueIds.length} venues)` : ''}`}
            </button>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="mb-3 font-display font-semibold">Upcoming menu</h2>
        <div className="space-y-2">
          {upcomingDays?.map((d: any) => (
            <div key={d.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
              <span className="font-medium">{d.menu_date} · {d.meal} · {d.venue?.name ?? 'No venue'}</span>
              <span className="text-slate-500">{d.items.map((i: any) => i.name).join(', ') || 'No dishes assigned'}</span>
            </div>
          ))}
          {!upcomingDays?.length && <p className="text-sm text-slate-400">Nothing planned yet.</p>}
        </div>
      </div>
    </div>
  );
}
