import { describe, it, expect, vi, afterEach } from 'vitest';
import { currentMealSlot } from '@/hooks/useMeals';

function mockHour(hour: number) {
  const fakeDate = new Date();
  fakeDate.setHours(hour, 0, 0, 0);
  vi.setSystemTime(fakeDate);
}

describe('currentMealSlot', () => {
  afterEach(() => vi.useRealTimers());

  it('returns breakfast before 10am', () => {
    vi.useFakeTimers();
    mockHour(8);
    expect(currentMealSlot()).toBe('breakfast');
  });

  it('returns lunch between 10am and 3pm', () => {
    vi.useFakeTimers();
    mockHour(13);
    expect(currentMealSlot()).toBe('lunch');
  });

  it('returns snacks between 3pm and 7pm', () => {
    vi.useFakeTimers();
    mockHour(17);
    expect(currentMealSlot()).toBe('snacks');
  });

  it('returns dinner after 7pm', () => {
    vi.useFakeTimers();
    mockHour(20);
    expect(currentMealSlot()).toBe('dinner');
  });

  it('treats exactly 10am as the lunch boundary, not breakfast', () => {
    vi.useFakeTimers();
    mockHour(10);
    expect(currentMealSlot()).toBe('lunch');
  });
});
