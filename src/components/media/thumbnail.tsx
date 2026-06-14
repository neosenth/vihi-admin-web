import * as React from 'react';
import { FileVideo } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Thumbnail({ src, className }: { src?: string; className?: string }) {
  const [error, setError] = React.useState(false);
  if (!src || error) {
    return (
      <div className={cn('flex items-center justify-center rounded bg-muted text-muted-foreground', className)}>
        <FileVideo className="size-4" />
      </div>
    );
  }
  return <img src={src} onError={() => setError(true)} alt="" className={cn('rounded object-cover', className)} />;
}
