import { describe, it, expect } from 'vitest';
import { isCollegeEmail, profileFromEmail } from '@/lib/supabase';

describe('isCollegeEmail', () => {
  it.each(['asha.25bcs10001@sst.scaler.com', 'asha@sst.scaler.com', ' Asha@SST.Scaler.com '])('accepts %s', (email) => {
    expect(isCollegeEmail(email)).toBe(true);
  });

  it.each(['asha@gmail.com', 'asha@scaler.com', 'asha@sst.scaler.com.evil.com', 'asha@evil-sst.scaler.com', 'a@b@sst.scaler.com', '@sst.scaler.com', ''])(
    'rejects "%s"',
    (email) => expect(isCollegeEmail(email)).toBe(false)
  );
});

describe('profileFromEmail', () => {
  it('reads the name and roll number', () => {
    expect(profileFromEmail('asha.25bcs10001@sst.scaler.com')).toEqual({ name: 'Asha', rollNumber: '25BCS10001' });
  });
  it('handles addresses without a roll number', () => {
    expect(profileFromEmail('asha.rao@sst.scaler.com')).toEqual({ name: 'Asha Rao', rollNumber: null });
  });
});
