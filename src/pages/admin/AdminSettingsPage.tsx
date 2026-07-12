import { useState } from 'react';
import { Plus, Store, MapPin } from 'lucide-react';
import { useVendors, useVenues, useCreateVendor, useUpdateVendor, useCreateVenue, useUpdateVenue } from '@/hooks/useVendorsAndVenues';

export default function AdminSettingsPage() {
  const { data: vendors } = useVendors(false);
  const { data: venues } = useVenues(false);
  const createVendor = useCreateVendor();
  const updateVendor = useUpdateVendor();
  const createVenue = useCreateVenue();
  const updateVenue = useUpdateVenue();
  const [newVendor, setNewVendor] = useState('');
  const [newVenue, setNewVenue] = useState('');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Settings</h1>
        <p className="text-sm text-slate-500">Manage the vendors and venues students can tag suggestions and issues with.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 font-display font-semibold"><Store className="h-4 w-4 text-primary-600" /> Vendors</h2>
          <form
            className="mb-4 flex gap-2"
            onSubmit={(e) => { e.preventDefault(); if (newVendor.trim()) { createVendor.mutate(newVendor.trim()); setNewVendor(''); } }}
          >
            <input className="input" placeholder="New vendor name" value={newVendor} onChange={(e) => setNewVendor(e.target.value)} />
            <button type="submit" className="btn-primary px-3"><Plus className="h-4 w-4" /></button>
          </form>
          <div className="space-y-2">
            {vendors?.map((v) => (
              <div key={v.id} className="flex items-center justify-between rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/60">
                <input
                  className="flex-1 bg-transparent text-sm outline-none"
                  defaultValue={v.name}
                  onBlur={(e) => { if (e.target.value.trim() && e.target.value !== v.name) updateVendor.mutate({ id: v.id, name: e.target.value.trim() }); }}
                />
                <label className="flex items-center gap-1.5 text-xs text-slate-500">
                  <input type="checkbox" checked={v.is_active} onChange={(e) => updateVendor.mutate({ id: v.id, is_active: e.target.checked })} />
                  Active
                </label>
              </div>
            ))}
            {!vendors?.length && <p className="text-sm text-slate-400">No vendors yet.</p>}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 font-display font-semibold"><MapPin className="h-4 w-4 text-primary-600" /> Venues</h2>
          <form
            className="mb-4 flex gap-2"
            onSubmit={(e) => { e.preventDefault(); if (newVenue.trim()) { createVenue.mutate(newVenue.trim()); setNewVenue(''); } }}
          >
            <input className="input" placeholder="New venue name" value={newVenue} onChange={(e) => setNewVenue(e.target.value)} />
            <button type="submit" className="btn-primary px-3"><Plus className="h-4 w-4" /></button>
          </form>
          <div className="space-y-2">
            {venues?.map((v) => (
              <div key={v.id} className="flex items-center justify-between rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/60">
                <input
                  className="flex-1 bg-transparent text-sm outline-none"
                  defaultValue={v.name}
                  onBlur={(e) => { if (e.target.value.trim() && e.target.value !== v.name) updateVenue.mutate({ id: v.id, name: e.target.value.trim() }); }}
                />
                <label className="flex items-center gap-1.5 text-xs text-slate-500">
                  <input type="checkbox" checked={v.is_active} onChange={(e) => updateVenue.mutate({ id: v.id, is_active: e.target.checked })} />
                  Active
                </label>
              </div>
            ))}
            {!venues?.length && <p className="text-sm text-slate-400">No venues yet.</p>}
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-400">
        Editable name fields save when you click away (blur). Unchecking "Active" hides a vendor/venue from student-facing
        dropdowns without deleting historical data already tagged with it.
      </p>
    </div>
  );
}
