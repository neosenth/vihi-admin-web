import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pagination, rpc, type PageInfo } from '@/lib/rpc';
import type { AdminProviderSummary, MutationReason } from '@/lib/types';

const SVC = '/admin.v1.AdminCatalogService';

function mkReason(reason: string, code = 'provider_moderation'): MutationReason {
  return { reasonCode: code, reason };
}

export type ProviderListParams = { query: string; status: string; page: number; pageSize: number };

export type ModerateAction = 'approve' | 'suspend' | 'reinstate';

export function useProviders(p: ProviderListParams) {
  return useQuery({
    queryKey: ['providers', p],
    placeholderData: keepPreviousData,
    queryFn: () =>
      rpc<{ providers: AdminProviderSummary[]; pagination?: PageInfo }>(`${SVC}/ListProvidersForReview`, {
        query: p.query || undefined,
        statusFilter: p.status || undefined,
        pagination: pagination(p.page, p.pageSize),
      }),
  });
}

export function useProviderDetail(userId?: string) {
  return useQuery({
    enabled: !!userId,
    queryKey: ['provider', userId],
    queryFn: () => rpc<{ provider: AdminProviderSummary }>(`${SVC}/GetProviderDetail`, { userId }),
  });
}

export function useProviderActions(userId?: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['providers'] });
    if (userId) qc.invalidateQueries({ queryKey: ['provider', userId] });
  };

  const moderate = useMutation({
    mutationFn: (v: { userId: string; action: ModerateAction; reason: string }) =>
      rpc<{ provider: AdminProviderSummary }>(`${SVC}/ModerateProviderProfile`, {
        userId: v.userId,
        action: v.action,
        reason: mkReason(v.reason),
      }),
    onSuccess: invalidate,
  });

  const setAcceptingBookings = useMutation({
    mutationFn: (v: { userId: string; acceptingBookings: boolean; reason: string }) =>
      rpc<{ provider: AdminProviderSummary }>(`${SVC}/SetProviderAcceptingBookings`, {
        userId: v.userId,
        acceptingBookings: v.acceptingBookings,
        reason: mkReason(v.reason, 'provider_availability'),
      }),
    onSuccess: invalidate,
  });

  return { moderate, setAcceptingBookings };
}
