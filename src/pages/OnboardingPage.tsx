import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

const YEARS = [1, 2, 3, 4, 5];

export default function OnboardingPage() {
  const { session, profile, loading, needsOnboarding, completeOnboarding } = useAuth();
  const [form, setForm] = useState({ name: '', roll_number: '', hostel: '', year: 1, branch: '' });
  const [saving, setSaving] = useState(false);

  if (loading) return null;
  if (!session) return <Navigate to="/login" replace />;
  if (!needsOnboarding && profile) return <Navigate to="/" replace />;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await completeOnboarding(form);
    setSaving(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <div className="w-full max-w-md animate-fade-in">
        <h1 className="mb-1 font-display text-2xl font-bold">Complete your profile</h1>
        <p className="mb-6 text-sm text-slate-500">This helps the committee route feedback correctly and keeps voting fair.</p>

        <form onSubmit={handleSubmit} className="card space-y-4 p-6">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Full name</label>
            <input required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Roll number</label>
            <input required className="input" value={form.roll_number} onChange={(e) => setForm({ ...form, roll_number: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Hostel</label>
              <input required className="input" value={form.hostel} onChange={(e) => setForm({ ...form, hostel: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Year</label>
              <select className="input" value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}>
                {YEARS.map((y) => (
                  <option key={y} value={y}>Year {y}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Branch</label>
            <input required className="input" value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} />
          </div>
          <button type="submit" disabled={saving} className="btn-primary w-full">
            {saving ? 'Saving…' : 'Enter MessConnect'}
          </button>
        </form>
      </div>
    </div>
  );
}
