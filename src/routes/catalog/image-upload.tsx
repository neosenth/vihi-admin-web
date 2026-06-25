import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { uploadCatalogImage } from './queries';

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
 * Curated-image picker: previews the current image and, on file select, runs the
 * presign → PUT → confirm flow and reports the canonical CDN URL via `onUploaded`.
 */
export function ImageUpload({
  purpose,
  label = 'Image',
  initialPreview,
  onUploaded,
}: {
  purpose: 'category' | 'banner';
  label?: string;
  initialPreview?: string;
  onUploaded: (rawUrl: string) => void;
}) {
  const [preview, setPreview] = React.useState<string | undefined>(toProxyPreview(initialPreview));
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState('');
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    setPreview(toProxyPreview(initialPreview));
  }, [initialPreview]);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const rawUrl = await uploadCatalogImage(file, purpose);
      setPreview(toProxyPreview(rawUrl));
      onUploaded(rawUrl);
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
        <div className="h-16 w-16 overflow-hidden rounded border bg-muted">
          {preview ? (
            <img src={preview} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">None</div>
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
          <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => inputRef.current?.click()}>
            {uploading ? 'Uploading…' : preview ? 'Replace image' : 'Upload image'}
          </Button>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
      </div>
    </div>
  );
}
