import { useQuery } from '@tanstack/react-query';
import { rpc } from '@/lib/rpc';
import type { GuestFunnel } from '@/lib/types';

// Omitting from/to lets the backend default to the last 7 days.
export function useGuestFunnel() {
  return useQuery({
    queryKey: ['guest-funnel'],
    queryFn: () => rpc<{ funnel: GuestFunnel }>('/admin.v1.AdminMetricsService/GetGuestFunnel', {}),
  });
}
