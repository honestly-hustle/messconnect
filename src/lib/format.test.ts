import { describe, it, expect } from 'vitest';
import { cleanSearch, formatWeek, localDate, timeAgo, weekStart } from '@/lib/format';

describe('localDate', () => {
  it('uses the local calendar day, even just after midnight', () => {
    expect(localDate(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  });
});

describe('weekStart', () => {
  it.each([
    [new Date(2026, 11, 21, 0, 5), 0, '2026-12-21'], // Monday, just after midnight
    [new Date(2026, 11, 27, 23, 55), 0, '2026-12-21'], // Sunday night
    [new Date(2026, 11, 26), 1, '2026-12-28'],
    [new Date(2027, 0, 2), 0, '2026-12-28'], // across the new year
  ])('%s, %i weeks on', (now, offset, monday) => expect(weekStart(offset, now)).toBe(monday));

  it('names the week', () => expect(formatWeek('2026-12-28')).toBe('28 Dec to 3 Jan'));
});

describe('timeAgo', () => {
  const now = new Date('2026-01-10T12:00:00Z').getTime();
  it.each([
    ['2026-01-10T11:59:40Z', 'just now'],
    ['2026-01-10T11:15:00Z', '45m ago'],
    ['2026-01-10T09:00:00Z', '3h ago'],
    ['2026-01-08T12:00:00Z', '2d ago'],
  ])('%s → %s', (at, label) => expect(timeAgo(at, now)).toBe(label));
});

describe('cleanSearch', () => {
  it('drops characters that would break a filter', () => {
    expect(cleanSearch('pav, (bhaji)% "x"')).toBe('pav bhaji x');
  });
});
