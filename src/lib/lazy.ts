import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

const RELOAD_FLAG_PREFIX = 'chunk-reload:';

/**
 * A dynamic-import failure usually means a new deploy replaced the hashed asset
 * the current (stale) index.html points at — the old chunk 404s. Match those
 * messages across browsers.
 */
export function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|dynamically imported module|chunkloaderror/i.test(
    msg,
  );
}

/**
 * lazy() that survives deploys. If a route chunk fails to load because a newer
 * build replaced it, force a one-time full reload so the browser fetches the
 * fresh index.html + asset manifest. A sessionStorage flag (cleared on success)
 * prevents reload loops when the failure is genuine (e.g. truly offline).
 */
export function lazyWithReload<T extends ComponentType<unknown>>(
  key: string,
  factory: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return lazy(async () => {
    const flagKey = RELOAD_FLAG_PREFIX + key;
    try {
      const mod = await factory();
      sessionStorage.removeItem(flagKey);
      return mod;
    } catch (err) {
      if (isChunkLoadError(err) && !sessionStorage.getItem(flagKey)) {
        sessionStorage.setItem(flagKey, '1');
        window.location.reload();
        // Stall render while the reload happens so React doesn't flash an error.
        return new Promise<{ default: T }>(() => {});
      }
      throw err;
    }
  });
}
