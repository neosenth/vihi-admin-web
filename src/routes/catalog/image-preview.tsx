import * as React from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

/**
 * Turn any stored image URL into a same-origin /cdn preview path. List/get
 * responses already arrive as `/cdn/...`; a freshly-confirmed upload is an
 * absolute CDN URL (token-gated, so it can't render directly in the console) —
 * map it to `/cdn/<key>` so the proxy injects a token.
 */
export function toProxyPreview(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('/cdn/')) return url;
  try {
    return '/cdn' + new URL(url).pathname;
  } catch {
    return url;
  }
}

/**
 * A thumbnail that opens a full-size lightbox on click. `src` may be a raw CDN
 * URL or an already-proxied `/cdn/...` path. Renders nothing clickable when
 * there's no image — callers supply their own empty placeholder.
 */
export function PreviewableImage({
  src,
  alt = '',
  className,
  title = 'Image preview',
}: {
  src?: string;
  alt?: string;
  className?: string;
  title?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const proxied = toProxyPreview(src);
  if (!proxied) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block cursor-zoom-in"
        title="Click to preview"
      >
        <img src={proxied} alt={alt} className={className} />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogTitle className="sr-only">{title}</DialogTitle>
          <img
            src={proxied}
            alt={alt}
            className="max-h-[70vh] w-full rounded-lg bg-muted object-contain"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
