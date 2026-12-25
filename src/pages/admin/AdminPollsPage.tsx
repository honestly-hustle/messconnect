import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { useAdminPolls, useCreatePoll, useDeletePoll } from '@/hooks/useAdmin';
import { formatDateTime, localDateTime } from '@/lib/format';
import { ErrorState, PageHeader, Skeletons } from '@/components/ui/Page';

const inAWeek = () => localDateTime(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));

export default function AdminPollsPage() {
  const { data: polls, isPending, isError, refetch } = useAdminPolls();
  const createPoll = useCreatePoll();
  const deletePoll = useDeletePoll();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [endsAt, setEndsAt] = useState(inAWeek);
  const [error, setError] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = options.map((o) => o.trim()).filter(Boolean);
    if (new Set(clean.map((o) => o.toLowerCase())).size !== clean.length) return setError('Two options are the same.');
    if (clean.length < 2) return setError('Add at least two options.');
    if (new Date(endsAt) <= new Date()) return setError('The closing time must be in the future.');
    setError('');
    createPoll.mutate(
      { question: question.trim(), options: clean, endsAt: new Date(endsAt).toISOString() },
      { onSuccess: () => { setQuestion(''); setOptions(['', '']); setEndsAt(inAWeek()); } }
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader title="Polls" hint="Open polls show on everyone's home page. One vote per student, and votes are secret." />

      <form onSubmit={handleSubmit} className="card space-y-4 p-5">
        <div>
          <label htmlFor="p-question" className="label">Question</label>
          <input id="p-question" required maxLength={160} className="input" placeholder="e.g. What should Sunday's special be?" value={question} onChange={(e) => setQuestion(e.target.value)} />
        </div>
        <fieldset className="space-y-2">
          <legend className="label">Options</legend>
          {options.map((o, i) => (
            <div key={i} className="flex gap-1">
              <input required maxLength={80} className="input" aria-label={`Option ${i + 1}`} placeholder={`Option ${i + 1}`} value={o} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} />
              {options.length > 2 && <button type="button" onClick={() => setOptions(options.filter((_, j) => j !== i))} className="btn-icon" aria-label={`Remove option ${i + 1}`}><X className="h-4 w-4" /></button>}
            </div>
          ))}
          {options.length < 6 && <button type="button" onClick={() => setOptions([...options, ''])} className="link flex min-h-9 items-center gap-1 text-sm"><Plus className="h-4 w-4" /> Add option</button>}
        </fieldset>
        <div>
          <label htmlFor="p-ends" className="label">Closes</label>
          <input id="p-ends" type="datetime-local" required className="input sm:w-auto" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
        </div>
        {error && <p role="alert" className="text-sm text-danger-600 dark:text-danger-300">{error}</p>}
        <button type="submit" disabled={createPoll.isPending} className="btn-primary">{createPoll.isPending ? 'Creating…' : 'Create poll'}</button>
      </form>

      <section>
        <h2 className="mb-3 text-lg font-bold">All polls</h2>
        {isPending && <Skeletons count={2} />}
        {isError && <ErrorState what="polls" onRetry={refetch} />}
        {polls && !polls.length && <p className="muted text-sm">No polls yet.</p>}
        <div className="space-y-3">
          {polls?.map((p) => {
            const total = p.vote_counts!.reduce((a, b) => a + b, 0);
            return (
              <article key={p.id} className="card p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold">{p.question}</h3>
                    <p className="muted text-sm">{total} vote{total === 1 ? '' : 's'}. {new Date(p.ends_at) > new Date() ? 'Closes' : 'Closed'} {formatDateTime(p.ends_at)}.</p>
                  </div>
                  <button type="button" onClick={() => { if (confirm('Delete this poll and its votes?')) deletePoll.mutate(p.id); }} className="btn-icon hover:!text-danger-600" aria-label="Delete poll"><Trash2 className="h-4 w-4" /></button>
                </div>
                <ul className="mt-3 space-y-2 text-sm">
                  {p.options.map((o, i) => (
                    <li key={i}>
                      <div className="flex justify-between gap-3"><span>{o}</span><span className="muted tabular-nums">{p.vote_counts![i]}</span></div>
                      <div className="mt-1 h-1.5 rounded-full bg-ink-200 dark:bg-ink-800"><div className="h-full rounded-full bg-primary-500 dark:bg-primary-300" style={{ width: `${total ? (p.vote_counts![i] / total) * 100 : 0}%` }} /></div>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
