import { describe, it, expect } from 'vitest';
import { menuFileKind } from '@/hooks/useWeekMenu';

const file = (name: string, type = '', size = 10) => {
  const f = new File(['x'], name, { type });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};

describe('menuFileKind', () => {
  it('accepts a PDF, Word files and photos', () => {
    expect(menuFileKind([file('menu.PDF', 'application/pdf')])).toBe('pdf');
    expect(menuFileKind([file('menu.docx')])).toBe('word'); // Windows without Office sends no type
    expect(menuFileKind([file('a.jpg', 'image/jpeg'), file('b.png', 'image/png')])).toBe('photos');
  });

  it('refuses anything else', () => {
    expect(() => menuFileKind([])).toThrow('Choose a file');
    expect(() => menuFileKind([file('menu.xlsx')])).toThrow('Use a PDF');
    expect(() => menuFileKind([file('a.pdf'), file('b.jpg', 'image/jpeg')])).toThrow('Upload one PDF');
    expect(() => menuFileKind([file('a.pdf', 'application/pdf', 16 * 1024 * 1024)])).toThrow('up to 15 MB');
  });
});
