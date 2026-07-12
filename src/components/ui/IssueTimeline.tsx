import { Check } from 'lucide-react';
import { ISSUE_STATUS_STEPS, type IssueStatus } from '@/types';

export default function IssueTimeline({ currentStatus }: { currentStatus: IssueStatus }) {
  const currentIndex = ISSUE_STATUS_STEPS.findIndex((s) => s.key === currentStatus);
  const isRejected = currentStatus === 'rejected';

  return (
    <div className="space-y-0">
      {ISSUE_STATUS_STEPS.map((step, i) => {
        const done = !isRejected && i <= currentIndex;
        const isLast = i === ISSUE_STATUS_STEPS.length - 1;
        return (
          <div key={step.key} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                  done ? 'bg-success-500 text-white' : 'bg-slate-200 text-slate-400 dark:bg-slate-700'
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              {!isLast && <div className={`w-0.5 flex-1 ${done ? 'bg-success-500' : 'bg-slate-200 dark:bg-slate-700'}`} style={{ minHeight: 24 }} />}
            </div>
            <p className={`pb-6 text-sm ${done ? 'font-medium text-slate-900 dark:text-slate-100' : 'text-slate-400'}`}>{step.label}</p>
          </div>
        );
      })}
      {isRejected && <p className="text-sm font-medium text-danger-600">This issue was reviewed and marked as not actionable.</p>}
    </div>
  );
}
