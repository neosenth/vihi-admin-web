/**
 * Compatibility surface. The canonical client now lives in `src/lib/rpc.ts`
 * and types in `src/lib/types.ts`; this module re-exports a couple of helpers
 * and keeps `pageFromResponse` for callers/tests.
 */
export { rpc, ApiError, pagination, setAuthToken, setUnauthorizedHandler } from './lib/rpc';
export type { PageInfo } from './lib/rpc';

export type Page<T> = {
  items: T[];
  totalItems: number;
  page: number;
  pageSize: number;
};

export function pageFromResponse<T>(
  items: T[],
  paginationResponse?: { totalItems?: number | string; page?: number | string; pageSize?: number | string },
): Page<T> {
  return {
    items,
    totalItems: Number(paginationResponse?.totalItems ?? items.length),
    page: Number(paginationResponse?.page ?? 1),
    pageSize: Number(paginationResponse?.pageSize ?? items.length ?? 25),
  };
}
