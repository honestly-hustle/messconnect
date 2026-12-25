/** Local calendar date as YYYY-MM-DD. `toISOString()` would give yesterday before 5:30am in India. */
export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Value for <input type="datetime-local">. */
export function localDateTime(d: Date) {
  return `${localDate(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Accepts a timestamp or a plain date; a plain date is read as local, not UTC. */
function parse(value: string) {
  return new Date(value.length === 10 ? `${value}T00:00:00` : value);
}

export function formatDate(value: string) {
  return parse(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDay(value: string) {
  return parse(value).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** Monday of the current week, or of the week `offset` weeks later. */
export function weekStart(offset = 0, now = new Date()) {
  return localDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + offset * 7));
}

/** "22 Dec to 28 Dec" for the week starting on that Monday. */
export function formatWeek(monday: string) {
  const start = parse(monday);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  const day = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return `${day(start)} to ${day(end)}`;
}

export function formatDateTime(value: string) {
  return parse(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export function timeAgo(value: string, now = Date.now()) {
  const minutes = Math.floor((now - new Date(value).getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h ago`;
  if (minutes < 60 * 24 * 7) return `${Math.floor(minutes / 1440)}d ago`;
  return formatDate(value);
}

/** Characters that carry meaning in a PostgREST filter would break the search. */
export function cleanSearch(value: string) {
  return value.replace(/[%_*,()"'\\:.]/g, ' ').replace(/\s+/g, ' ').trim();
}
