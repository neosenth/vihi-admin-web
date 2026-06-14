import * as React from 'react';
import { FileVideo } from 'lucide-react';
import { cn } from '@/lib/utils';

// Portrait (3:4) thumbnail — platform media is vertical. Callers set the width
// (e.g. `w-9`); height follows from the aspect ratio.
export function Thumbnail({ src, className }: { src?: string; className?: string }) {
  const [error, setError] = React.useState(false);
  if (!src || error) {
    return (
      <div className={cn('flex aspect-[3/4] items-center justify-center rounded bg-muted text-muted-foreground', className)}>
        <FileVideo className="size-4" />
      </div>
    );
  }
  return <img src={src} onError={() => setError(true)} alt="" className={cn('aspect-[3/4] rounded object-cover', className)} />;
}
