/** The canvas as a JPEG file. */
export async function toJpeg(canvas: HTMLCanvasElement, quality = 0.82): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error('That image could not be read.');
  return blob;
}

/** Shrinks to at most `maxSide` pixels. Phone photos are 5–10 MB, painful on mess Wi-Fi. */
export async function compressPhoto(file: File, maxSide = 1600): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff'; // PNG transparency would turn black
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await toJpeg(canvas);
  } catch {
    throw new Error('That photo could not be read. Try a JPG or PNG.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
