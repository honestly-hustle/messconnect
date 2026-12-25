import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { toJpeg } from '@/lib/image';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export const MAX_PAGES = 12;

/** Turns each PDF page into a JPEG. Import this file lazily: the library is large and only the committee needs it. */
export async function pdfToImages(file: File): Promise<Blob[]> {
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await task.promise.catch((e: { name?: string }) => {
      throw new Error(e?.name === 'PasswordException' ? 'That PDF has a password. Upload one without it.' : 'That PDF could not be read. Try exporting it again.');
    });
    if (pdf.numPages > MAX_PAGES) throw new Error(`That PDF has ${pdf.numPages} pages. A weekly menu can have up to ${MAX_PAGES}.`);
    const images: Blob[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const base = page.getViewport({ scale: 1 });
      // Menus are dense tables, so keep enough pixels to zoom in.
      const viewport = page.getViewport({ scale: 2400 / Math.max(base.width, base.height) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvasContext: canvas.getContext('2d')!, viewport }).promise;
      images.push(await toJpeg(canvas, 0.85));
      canvas.width = 0; // frees the memory straight away, which phones need
    }
    return images;
  } finally {
    await task.destroy();
  }
}
