import * as React from 'react';
import Cropper, { type Area } from 'react-easy-crop';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { getCroppedBlob, type PixelCrop } from './crop-image';
import { uploadCatalogImage } from './queries';

/**
 * Per-use-case image spec: the crop aspect ratio (what the admin frames) and the
 * fixed output pixel size every uploaded image is normalised to. Keeps catalog
 * tiles and home banners visually consistent regardless of the source image.
 *  - category : 3:2 tile (matches the home grid's childAspectRatio 1.5)
 *  - bannerHero: ~5:4 full-width hero card (home hero is full width × 280)
 *  - bannerPromo: 5:2 short wide strip (home combo banner is full width × 132)
 */
export type ImageSpec = { aspect: number; outputWidth: number; outputHeight: number; label: string };

export const IMAGE_SPECS = {
  category: { aspect: 3 / 2, outputWidth: 900, outputHeight: 600, label: '3:2' },
  bannerHero: { aspect: 5 / 4, outputWidth: 1100, outputHeight: 880, label: '5:4' },
  bannerPromo: { aspect: 5 / 2, outputWidth: 1250, outputHeight: 500, label: '5:2' },
} satisfies Record<string, ImageSpec>;

/**
 * Turn any stored image URL into a same-origin /cdn preview path. List/get
 * responses already arrive as `/cdn/...`; a freshly-confirmed upload is an
 * absolute CDN URL (token-gated, so it can't render directly in the console) —
 * map it to `/cdn/<key>` so the proxy injects a token.
 */
function toProxyPreview(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('/cdn/')) return url;
  try {
    return '/cdn' + new URL(url).pathname;
  } catch {
    return url;
  }
}

/**
 * Curated-image picker. On file select it opens a crop modal that enforces the
 * use-case aspect ratio + output size, then runs the same-origin upload proxy
 * and reports the canonical CDN URL via `onUploaded`.
 */
export function ImageUpload({
  purpose,
  spec,
  label = 'Image',
  initialPreview,
  onUploaded,
}: {
  purpose: 'category' | 'banner';
  /** Crop aspect + output size; defaults to the category spec. */
  spec?: ImageSpec;
  label?: string;
  initialPreview?: string;
  onUploaded: (rawUrl: string) => void;
}) {
  const activeSpec = spec ?? IMAGE_SPECS.category;
  const [preview, setPreview] = React.useState<string | undefined>(toProxyPreview(initialPreview));
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [cropSrc, setCropSrc] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    setPreview(toProxyPreview(initialPreview));
  }, [initialPreview]);

  // Revoke the object URL once the crop modal closes (avoid leaks).
  React.useEffect(() => {
    return () => {
      if (cropSrc) URL.revokeObjectURL(cropSrc);
    };
  }, [cropSrc]);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file
    if (!file) return;
    setError('');
    setCropSrc(URL.createObjectURL(file));
  }

  async function handleCropped(crop: PixelCrop) {
    if (!cropSrc) return;
    setUploading(true);
    setError('');
    try {
      const blob = await getCroppedBlob(cropSrc, crop, activeSpec.outputWidth, activeSpec.outputHeight);
      const rawUrl = await uploadCatalogImage(blob, purpose, `${purpose}.jpg`);
      setPreview(toProxyPreview(rawUrl));
      onUploaded(rawUrl);
      URL.revokeObjectURL(cropSrc);
      setCropSrc(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="flex items-center gap-3">
        <div
          className="overflow-hidden rounded border bg-muted"
          style={{ width: 64, height: 64 / activeSpec.aspect }}
        >
          {preview ? (
            <img src={preview} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
              None
            </div>
          )}
        </div>
        <div className="space-y-1">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleFile}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? 'Uploading…' : preview ? 'Replace image' : 'Upload image'}
          </Button>
          <p className="text-xs text-muted-foreground">Cropped to {activeSpec.label}</p>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
      </div>

      <CropModal
        src={cropSrc}
        aspect={activeSpec.aspect}
        busy={uploading}
        onCancel={() => {
          if (cropSrc) URL.revokeObjectURL(cropSrc);
          setCropSrc(null);
        }}
        onConfirm={handleCropped}
      />
    </div>
  );
}

/** Pan/zoom crop modal that locks to the given aspect ratio. */
function CropModal({
  src,
  aspect,
  busy,
  onCancel,
  onConfirm,
}: {
  src: string | null;
  aspect: number;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (crop: PixelCrop) => void;
}) {
  const [crop, setCrop] = React.useState({ x: 0, y: 0 });
  const [zoom, setZoom] = React.useState(1);
  const areaRef = React.useRef<PixelCrop | null>(null);

  // Reset transform each time a new image opens.
  React.useEffect(() => {
    if (src) {
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      areaRef.current = null;
    }
  }, [src]);

  return (
    <Dialog open={!!src} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Crop image</DialogTitle>
          <DialogDescription>
            Drag to reposition and use the slider to zoom. The frame is locked to the required ratio.
          </DialogDescription>
        </DialogHeader>
        <div className="relative h-72 w-full overflow-hidden rounded-lg bg-muted">
          {src && (
            <Cropper
              image={src}
              crop={crop}
              zoom={zoom}
              aspect={aspect}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={(_area: Area, pixels: Area) => {
                areaRef.current = pixels;
              }}
            />
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">Zoom</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-full"
            aria-label="Zoom"
          />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={busy}
            onClick={() => areaRef.current && onConfirm(areaRef.current)}
          >
            {busy ? 'Uploading…' : 'Crop & upload'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
