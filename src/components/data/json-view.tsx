import * as React from 'react';
import { ImageOff } from 'lucide-react';
import { cn } from '@/lib/utils';

type FoundImage = { path: string; src: string };

// Base64 magic-byte prefixes → MIME, for detecting bare (non-data-URL) images.
const IMG_MAGIC: Record<string, string> = {
  '/9j/': 'image/jpeg',
  iVBORw0KGgo: 'image/png',
  R0lGOD: 'image/gif',
  UklGR: 'image/webp',
};

/** Returns a renderable image src if the string is a base64 image, else null. */
function asImageSrc(value: string): string | null {
  const v = value.trim();
  if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(v)) return v;
  if (v.length > 64 && /^[A-Za-z0-9+/=\r\n]+$/.test(v)) {
    for (const [prefix, mime] of Object.entries(IMG_MAGIC)) {
      if (v.startsWith(prefix)) return `data:${mime};base64,${v.replace(/\s+/g, '')}`;
    }
  }
  return null;
}

function walk(node: unknown, path: string, out: FoundImage[]) {
  if (typeof node === 'string') {
    const src = asImageSrc(node);
    if (src) out.push({ path: path || 'value', src });
    return;
  }
  if (Array.isArray(node)) {
    node.forEach((v, i) => walk(v, `${path}[${i}]`, out));
    return;
  }
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k, out);
  }
}

// Replace base64 image blobs with a short placeholder so the JSON stays readable;
// the images themselves are rendered as a gallery above.
function redactImages(node: unknown): unknown {
  if (typeof node === 'string') {
    return asImageSrc(node) ? `«base64 image · ${node.length} chars»` : node;
  }
  if (Array.isArray(node)) return node.map(redactImages);
  if (node && typeof node === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) out[k] = redactImages(v);
    return out;
  }
  return node;
}

/**
 * Pretty-prints a JSON string and surfaces any embedded base64 images as an
 * inline gallery (Digio payloads carry the Aadhaar photo this way). Falls back
 * to showing the raw text when the payload is not valid JSON.
 */
export function JsonView({ json, className }: { json?: string; className?: string }) {
  const { pretty, images, parseError } = React.useMemo(() => {
    if (!json?.trim()) return { pretty: '', images: [] as FoundImage[], parseError: false };
    try {
      const parsed = JSON.parse(json);
      const imgs: FoundImage[] = [];
      walk(parsed, '', imgs);
      return { pretty: JSON.stringify(redactImages(parsed), null, 2), images: imgs, parseError: false };
    } catch {
      return { pretty: json, images: [] as FoundImage[], parseError: true };
    }
  }, [json]);

  if (!json?.trim()) return <p className="text-sm text-muted-foreground">No payload.</p>;

  return (
    <div className={cn('space-y-3', className)}>
      {images.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {images.map((img) => (
            <figure key={img.path} className="space-y-1">
              <Base64Image src={img.src} />
              <figcaption className="max-w-[120px] truncate font-mono text-[10px] text-muted-foreground" title={img.path}>
                {img.path}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      <pre className="max-h-80 overflow-auto rounded-lg border bg-muted/40 p-3 text-xs leading-relaxed">{pretty}</pre>
      {parseError && <p className="text-xs text-muted-foreground">Payload is not valid JSON; shown raw.</p>}
    </div>
  );
}

function Base64Image({ src }: { src: string }) {
  const [error, setError] = React.useState(false);
  if (error) {
    return (
      <div className="flex h-32 w-[110px] items-center justify-center rounded-lg border bg-muted text-muted-foreground">
        <ImageOff className="size-4" />
      </div>
    );
  }
  return (
    <a href={src} target="_blank" rel="noreferrer" title="Open full size">
      <img src={src} onError={() => setError(true)} alt="" className="h-32 w-[110px] rounded-lg border bg-black object-contain" />
    </a>
  );
}
