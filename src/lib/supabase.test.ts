import { describe, it, expect } from 'vitest';
import { isCollegeEmail } from '@/lib/supabase';

describe('isCollegeEmail', () => {
  it('accepts an email on the configured college domain', () => {
    expect(isCollegeEmail('priya@youtcollege.edu')).toBe(true);
  });

  it('is case-insensitive on the domain', () => {
    expect(isCollegeEmail('priya@YOUTCOLLEGE.EDU')).toBe(true);
  });

  it('rejects a personal email provider', () => {
    expect(isCollegeEmail('priya@gmail.com')).toBe(false);
  });

  it('rejects a domain that merely contains the college domain as a substring', () => {
    // e.g. "priya@youtcollege.edu.evil.com" must NOT pass — endsWith, not includes.
    expect(isCollegeEmail('priya@youtcollege.edu.evil.com')).toBe(false);
  });

  it('rejects an empty string', () => {
    expect(isCollegeEmail('')).toBe(false);
  });
});
