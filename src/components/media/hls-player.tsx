import * as React from 'react';
import { FileVideo } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Attach an HLS stream to a <video>, preferring native playback (Safari) and
 * falling back to hls.js. hls.js is imported dynamically so it only loads when a
 * preview is actually rendered (keeps it out of the main/content bundle).
 */
function useHls(src: string | undefined, videoRef: React.RefObject<HTMLVideoElement | null>) {
  const [error, setError] = React.useState(false);

  React.useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;
    setError(false);

    // Native HLS (Safari / iOS).
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src;
      return;
    }

    let destroyed = false;
    let instance: { destroy: () => void } | null = null;

    import('hls.js')
      .then(({ default: Hls }) => {
        if (destroyed || !videoRef.current) return;
        if (!Hls.isSupported()) {
          setError(true);
          return;
        }
        const hls = new Hls({ enableWorker: true, backBufferLength: 90 });
        instance = hls;
        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (data.fatal) setError(true);
        });
        hls.loadSource(src);
        hls.attachMedia(videoRef.current);
      })
      .catch(() => setError(true));

    return () => {
      destroyed = true;
      instance?.destroy();
    };
  }, [src, videoRef]);

  return error;
}

export function HlsPlayer({ src, poster, className }: { src?: string; poster?: string; className?: string }) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const error = useHls(src, videoRef);

  if (!src) {
    return (
      <div
        className={cn(
          'mx-auto flex aspect-[9/16] w-full max-w-[260px] items-center justify-center rounded-lg border bg-muted text-muted-foreground',
          className,
        )}
      >
        <div className="flex flex-col items-center gap-2 text-sm">
          <FileVideo className="size-6" />
          No media to preview
        </div>
      </div>
    );
  }

  // Vertical (9:16) player — all platform videos are portrait; constrain the
  // width so the tall player stays a sensible size in the detail sheet.
  return (
    <div className={cn('relative mx-auto w-full max-w-[260px] overflow-hidden rounded-lg border bg-black', className)}>
      <video ref={videoRef} poster={poster} controls playsInline className="aspect-[9/16] w-full bg-black object-contain" />
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-sm text-white">
          Unable to load this stream
        </div>
      )}
    </div>
  );
}
