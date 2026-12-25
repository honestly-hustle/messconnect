const TONES = [
  'bg-primary-100 text-primary-700 dark:bg-primary-800 dark:text-primary-100',
  'bg-warning-100 text-warning-700 dark:bg-warning-700 dark:text-warning-50',
  'bg-success-100 text-success-700 dark:bg-success-700 dark:text-success-50',
  'bg-ink-200 text-ink-700 dark:bg-ink-700 dark:text-ink-100',
];

/** Initials drawn locally, so student names are never sent to an avatar service. */
export default function Avatar({ name = '?', className = 'h-9 w-9 text-sm' }: { name?: string; className?: string }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  const tone = TONES[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % TONES.length];
  return (
    <span aria-hidden className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold ${tone} ${className}`}>
      {initials}
    </span>
  );
}
