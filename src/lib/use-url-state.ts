import { useSearchParams } from 'react-router-dom';

/** Helpers for reading/writing list state (filters, page) in the URL query string. */
export function useUrlState() {
  const [params, setParams] = useSearchParams();

  const get = (key: string, fallback = '') => params.get(key) ?? fallback;

  const getNum = (key: string, fallback: number) => {
    const v = Number(params.get(key));
    return Number.isFinite(v) && v > 0 ? v : fallback;
  };

  const set = (updates: Record<string, string | number | undefined | null>) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(updates)) {
          if (value === '' || value === undefined || value === null) next.delete(key);
          else next.set(key, String(value));
        }
        return next;
      },
      { replace: true },
    );
  };

  return { params, get, getNum, set };
}
