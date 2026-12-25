import { Star } from 'lucide-react';

export function Stars({ value, className = 'h-4 w-4' }: { value: number; className?: string }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`${className} ${value >= n ? 'fill-warning-400 text-warning-400' : 'text-current opacity-30'}`} />
      ))}
    </span>
  );
}

export function StarPicker({ value, onPick, disabled, className = 'h-8 w-8' }: { value: number; onPick: (n: number) => void; disabled?: boolean; className?: string }) {
  return (
    <div className="-ml-1.5 flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={disabled}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          aria-pressed={value === n}
          onClick={() => onPick(n)}
          className="rounded-lg p-1.5 transition-transform enabled:hover:scale-110 disabled:opacity-40"
        >
          <Star className={`${className} ${value >= n ? 'fill-warning-400 text-warning-400' : 'text-current opacity-50'}`} />
        </button>
      ))}
    </div>
  );
}
