import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useVendors, useVenues, useCreateVendor, useUpdateVendor, useCreateVenue, useUpdateVenue } from '@/hooks/useVendorsAndVenues';
import { PageHeader } from '@/components/ui/Page';

export default function AdminSettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" hint="Give your venues and vendors their real names. Switching one off hides it from students and keeps its history." />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <NameList title="Venues" single="venue" rows={useVenues(false).data} create={useCreateVenue()} update={useUpdateVenue()} />
        <NameList title="Vendors" single="vendor" rows={useVendors(false).data} create={useCreateVendor()} update={useUpdateVendor()} />
      </div>
    </div>
  );
}

function NameList({ title, single, rows, create, update }: {
  title: string;
  single: string;
  rows?: { id: string; name: string; is_active: boolean }[];
  create: { mutate: (name: string, opts: { onSuccess: () => void }) => void; isPending: boolean };
  update: { mutate: (patch: { id: string; name?: string; is_active?: boolean }) => void };
}) {
  const [name, setName] = useState('');
  return (
    <section className="card p-5">
      <h2 className="mb-3 text-lg font-bold">{title}</h2>
      <ul className="space-y-2">
        {rows?.map((r) => (
          <li key={r.id} className="flex items-center gap-3">
            <input
              aria-label={`Name of ${r.name}`} maxLength={60} className={`input ${r.is_active ? '' : 'opacity-60'}`} defaultValue={r.name}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
              onBlur={(e) => {
                const next = e.target.value.trim();
                if (!next) e.target.value = r.name;
                else if (next !== r.name) update.mutate({ id: r.id, name: next });
              }}
            />
            <label className="flex shrink-0 items-center gap-1.5 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-primary-600" checked={r.is_active} onChange={(e) => update.mutate({ id: r.id, is_active: e.target.checked })} /> On
            </label>
          </li>
        ))}
      </ul>
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) create.mutate(name.trim(), { onSuccess: () => setName('') }); }}>
        <input className="input" maxLength={60} placeholder={`New ${single}`} aria-label={`New ${single} name`} value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" disabled={create.isPending || !name.trim()} className="btn-secondary"><Plus className="h-4 w-4" /> Add</button>
      </form>
    </section>
  );
}
