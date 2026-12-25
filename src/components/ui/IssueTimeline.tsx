import { Check, X } from 'lucide-react';
import { ISSUE_STATUS, ISSUE_STEPS } from '@/lib/labels';
import { formatDateTime } from '@/lib/format';
import type { IssueStatus, IssueTimelineEntry } from '@/types';

export default function IssueTimeline({ currentStatus, entries }: { currentStatus: IssueStatus; entries: IssueTimelineEntry[] }) {
  const rejected = currentStatus === 'rejected';
  // A rejected issue never gets the remaining steps: show what happened, then the outcome.
  const steps: IssueStatus[] = rejected ? [...ISSUE_STEPS.filter((s) => entries.some((e) => e.status === s)), 'rejected'] : ISSUE_STEPS;
  const currentIndex = steps.indexOf(currentStatus);

  return (
    <ol>
      {steps.map((step, i) => {
        const done = i <= currentIndex;
        const isLast = i === steps.length - 1;
        const updates = done ? entries.filter((e) => e.status === step) : [];
        const reached = updates[updates.length - 1];
        return (
          <li key={step} className="flex gap-3" aria-current={i === currentIndex ? 'step' : undefined}>
            <div className="flex flex-col items-center">
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                step === 'rejected' ? 'bg-danger-500 text-white' : done ? 'bg-success-500 text-white' : 'border-2 border-ink-200 dark:border-ink-700'
              }`}>
                {step === 'rejected' ? <X className="h-4 w-4" /> : done && <Check className="h-4 w-4" />}
              </span>
              {!isLast && <span className={`min-h-4 w-0.5 flex-1 ${i < currentIndex ? 'bg-success-500' : 'bg-ink-200 dark:bg-ink-700'}`} />}
            </div>
            <div className={`min-w-0 text-sm ${isLast ? '' : 'pb-4'}`}>
              <p className={`leading-6 ${done ? 'font-medium' : 'muted'}`}>{ISSUE_STATUS[step].label}</p>
              {reached && <p className="muted text-xs">{formatDateTime(reached.created_at)}</p>}
              {updates.filter((u) => u.note).map((u) => <p key={u.id} className="mt-1.5 break-words rounded-lg bg-ink-100 px-3 py-2 dark:bg-ink-800">{u.note}</p>)}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
