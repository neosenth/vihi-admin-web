/** Crop region in the source image's natural pixels (from react-easy-crop). */
export type PixelCrop = { x: number; y: number; width: number; height: number };

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.addEventListener('load', () => resolve(img));
    img.addEventListener('error', () => reject(new Error('Could not load image')));
    img.src = src;
  });
}

/**
 * Render the selected crop region onto a fixed-size canvas and encode it. This
 * normalises every uploaded image to a known aspect ratio AND pixel size per
 * use-case, so catalog tiles / banners stay visually consistent regardless of
 * the source. JPEG (no alpha) on a white backing keeps files small; transparent
 * PNG sources flatten onto white instead of going black.
 */
export async function getCroppedBlob(
  imageSrc: string,
  crop: PixelCrop,
  outWidth: number,
  outHeight: number,
  mime: 'image/jpeg' | 'image/webp' = 'image/jpeg',
  quality = 0.85,
): Promise<Blob> {
  const image = await loadImage(imageSrc);
  const canvas = document.createElement('canvas');
  canvas.width = outWidth;
  canvas.height = outHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outWidth, outHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, outWidth, outHeight);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode image'))),
      mime,
      quality,
    );
  });
}
