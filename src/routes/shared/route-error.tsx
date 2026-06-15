import { useRouteError } from 'react-router-dom';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { EmptyState } from '@/components/data/empty-state';
import { Button } from '@/components/ui/button';
import { isChunkLoadError } from '@/lib/lazy';

/**
 * Route-level error boundary. The common stale-deploy case (a route chunk 404s
 * after a new build) auto-recovers in lazyWithReload; this boundary is the
 * friendly fallback for anything that still reaches it — a clear "reload" card
 * instead of React Router's raw "Unexpected Application Error" screen.
 */
export function RouteErrorBoundary() {
  const error = useRouteError();
  const chunkError = isChunkLoadError(error);

  if (import.meta.env.DEV) console.error('Route error:', error);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <EmptyState
        icon={chunkError ? RefreshCw : TriangleAlert}
        title={chunkError ? 'A new version is available' : 'Something went wrong'}
        description={
          chunkError
            ? 'The console was updated in the background. Reload to get the latest version.'
            : 'An unexpected error occurred while loading this page. Reloading usually fixes it.'
        }
        action={
          <Button
            onClick={() => {
              // Clear any one-shot reload guards so a manual reload always runs.
              try {
                Object.keys(sessionStorage)
                  .filter((k) => k.startsWith('chunk-reload:'))
                  .forEach((k) => sessionStorage.removeItem(k));
              } catch {
                /* ignore */
              }
              window.location.reload();
            }}
          >
            <RefreshCw /> Reload
          </Button>
        }
      />
    </div>
  );
}
