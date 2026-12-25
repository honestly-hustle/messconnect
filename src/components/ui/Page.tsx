import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export function PageHeader({ title, hint, children }: { title: string; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {hint && <p className="muted mt-1 max-w-prose text-sm">{hint}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function EmptyState({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-ink-300 px-6 py-10 text-center dark:border-ink-700">
      <p className="font-display text-lg font-semibold">{title}</p>
      {hint && <p className="muted mx-auto mt-1 max-w-sm text-sm">{hint}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

export function ErrorState({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <EmptyState title={`Couldn't load ${what}`} hint="Check your connection and try again.">
      <button type="button" className="btn-secondary" onClick={onRetry}>Try again</button>
    </EmptyState>
  );
}

export function Skeletons({ count = 3, className = 'h-28' }: { count?: number; className?: string }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => <div key={i} className={`skeleton w-full ${className}`} />)}
    </div>
  );
}

export function FullPageSpinner() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Loading">
      <Loader2 className="h-6 w-6 animate-spin text-primary-600 dark:text-primary-300" />
    </div>
  );
}

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-xl bg-ink-200/60 p-1 dark:bg-ink-800">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-9 grow whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors ${
            value === o.value ? 'bg-white text-ink-900 shadow-sm dark:bg-ink-950 dark:text-ink-50' : 'text-ink-600 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
