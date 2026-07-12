import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { exportToCsv } from '@/hooks/useAdmin';
import toast from 'react-hot-toast';

vi.mock('react-hot-toast', () => ({
  default: { error: vi.fn(), success: vi.fn() },
}));

describe('exportToCsv', () => {
  let capturedText: string | null = null;
  let clickSpy: ReturnType<typeof vi.spyOn>;
  const RealBlob = globalThis.Blob;

  beforeEach(() => {
    capturedText = null;
    // jsdom's Blob polyfill doesn't implement .text(), so capture the raw
    // parts passed to the constructor instead of reading them back.
    vi.stubGlobal('Blob', class {
      constructor(parts: string[]) { capturedText = parts.join(''); }
    });
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:mock-url'),
      revokeObjectURL: vi.fn(),
    });
    clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    globalThis.Blob = RealBlob;
    clickSpy.mockRestore();
    vi.clearAllMocks();
  });

  it('shows an error and does nothing when there are no rows', () => {
    exportToCsv('empty.csv', []);
    expect(toast.error).toHaveBeenCalledWith('Nothing to export');
    expect(clickSpy).not.toHaveBeenCalled();
  });

  it('builds a CSV blob with a header row and triggers a download', () => {
    exportToCsv('users.csv', [{ name: 'Priya', roll_number: '21CS001' }]);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(capturedText).toBe('"name","roll_number"\n"Priya","21CS001"');
  });

  it('escapes embedded quotes and commas correctly', () => {
    exportToCsv('data.csv', [{ title: 'Add "Pav Bhaji", weekly' }]);
    expect(capturedText).toBe('"title"\n"Add ""Pav Bhaji"", weekly"');
  });

  it('renders null/undefined values as empty strings rather than "null"/"undefined"', () => {
    exportToCsv('data.csv', [{ note: null as unknown as string }]);
    expect(capturedText).toBe('"note"\n""');
  });
});
