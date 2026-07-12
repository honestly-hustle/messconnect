import { useState } from 'react';
import { Plus, Vote as VoteIcon, X, Trash2 } from 'lucide-react';
import { useAdminPolls, useCreatePoll, useDeletePoll } from '@/hooks/useAdmin';

function defaultEndsAt() {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString().slice(0, 16);
}

export default function AdminPollsPage() {
  const { data: polls, isLoading } = useAdminPolls();
  const createPoll = useCreatePoll();
  const deletePoll = useDeletePoll();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [endsAt, setEndsAt] = useState(defaultEndsAt());

  function updateOption(i: number, value: string) {
    setOptions((prev) => prev.map((o, idx) => (idx === i ? value : o)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
    if (cleanOptions.length < 2) return;
    await createPoll.mutateAsync({ question, options: cleanOptions, endsAt: new Date(endsAt).toISOString() });
    setQuestion('');
    setOptions(['', '']);
    setEndsAt(defaultEndsAt());
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Polls</h1>
        <p className="text-sm text-slate-500">Create a weekly vote — e.g. choosing Sunday's special.</p>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-3 p-5">
        <input required className="input" placeholder="Question (e.g. Choose Sunday's Special)" value={question} onChange={(e) => setQuestion(e.target.value)} />

        <div className="space-y-2">
          {options.map((o, i) => (
            <div key={i} className="flex gap-2">
              <input
                required
                className="input"
                placeholder={`Option ${i + 1}`}
                value={o}
                onChange={(e) => updateOption(i, e.target.value)}
              />
              {options.length > 2 && (
                <button type="button" onClick={() => setOptions(options.filter((_, idx) => idx !== i))} className="btn-secondary px-2">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
          {options.length < 6 && (
            <button type="button" onClick={() => setOptions([...options, ''])} className="text-xs font-medium text-primary-600 hover:underline">
              <Plus className="mr-1 inline h-3 w-3" /> Add option
            </button>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Voting ends</label>
          <input type="datetime-local" className="input" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
        </div>

        <button type="submit" disabled={createPoll.isPending} className="btn-primary">
          {createPoll.isPending ? 'Creating…' : 'Create poll'}
        </button>
      </form>

      {isLoading && <div className="skeleton h-24 w-full" />}
      <div className="space-y-3">
        {polls?.map((p) => (
          <div key={p.id} className="card p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <VoteIcon className="h-4 w-4 text-primary-600" />
                <h3 className="font-display font-semibold">{p.question}</h3>
              </div>
              <button
                onClick={() => { if (confirm('Delete this poll? Votes cast on it will be removed too.')) deletePoll.mutate(p.id); }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-danger-50 hover:text-danger-600 dark:hover:bg-danger-600/10"
                title="Delete poll"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Options: {p.options.join(', ')} · Ends {new Date(p.ends_at).toLocaleString()}
            </p>
          </div>
        ))}
        {!isLoading && !polls?.length && <p className="text-sm text-slate-400">No polls created yet.</p>}
      </div>
    </div>
  );
}
