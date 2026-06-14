import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './rpc';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: true,
      retry: (failureCount, error) => {
        // Don't retry auth/permission errors; retry transient ones once.
        if (error instanceof ApiError && [400, 401, 403, 404].includes(error.status)) return false;
        return failureCount < 1;
      },
    },
    mutations: {
      retry: false,
    },
  },
});
