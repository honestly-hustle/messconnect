import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { profileFromEmail } from '@/lib/supabase';

/** Used for first-time setup and for editing later. */
export default function ProfileForm({ submitLabel, onSaved }: { submitLabel: string; onSaved: () => void }) {
  const { session, profile, saveProfile } = useAuth();
  const email = session?.user.email ?? '';
  const guess = profileFromEmail(email);
  const fixedRoll = profile?.roll_number ?? guess.rollNumber;
  const [form, setForm] = useState({
    name: profile?.name ?? (session?.user.user_metadata?.full_name as string | undefined) ?? guess.name,
    roll_number: fixedRoll ?? '',
    hostel: profile?.hostel ?? '',
    year: profile?.year ?? 1,
    branch: profile?.branch ?? '',
  });
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const ok = await saveProfile(form);
    setSaving(false);
    if (ok) onSaved();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="pf-name" className="label">Full name</label>
        <input id="pf-name" required minLength={2} maxLength={80} autoComplete="name" className="input" value={form.name} onChange={(e) => set({ name: e.target.value })} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="pf-roll" className="label">Roll number{!fixedRoll && ' (if any)'}</label>
          <input id="pf-roll" maxLength={20} disabled={!!fixedRoll} className="input uppercase disabled:bg-ink-100 disabled:text-ink-500 dark:disabled:bg-ink-800" value={form.roll_number} onChange={(e) => set({ roll_number: e.target.value })} />
        </div>
        <div>
          <label htmlFor="pf-year" className="label">Year</label>
          <select id="pf-year" className="input" value={form.year} onChange={(e) => set({ year: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5].map((y) => <option key={y} value={y}>Year {y}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="pf-hostel" className="label">Hostel (optional)</label>
          <input id="pf-hostel" maxLength={60} className="input" value={form.hostel} onChange={(e) => set({ hostel: e.target.value })} />
        </div>
        <div>
          <label htmlFor="pf-branch" className="label">Branch (optional)</label>
          <input id="pf-branch" maxLength={60} className="input" value={form.branch} onChange={(e) => set({ branch: e.target.value })} />
        </div>
      </div>
      <button type="submit" disabled={saving} className="btn-primary w-full">{saving ? 'Saving…' : submitLabel}</button>
    </form>
  );
}
