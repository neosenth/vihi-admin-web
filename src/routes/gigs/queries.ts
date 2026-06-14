import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pagination, rpc, type PageInfo } from '@/lib/rpc';
import type { AdminGig, AdminUserIdentity, MutationReason } from '@/lib/types';

export type GigListParams = { query: string; status: string; user: string; page: number; pageSize: number };

function mkReason(reason: string, code = 'manual_review'): MutationReason {
  return { reasonCode: code, reason };
}

export function useGigs(p: GigListParams) {
  return useQuery({
    queryKey: ['gigs', p],
    placeholderData: keepPreviousData,
    queryFn: () =>
      rpc<{ gigs: AdminGig[]; pagination?: PageInfo; users?: AdminUserIdentity[] }>('/admin.v1.AdminGigService/ListGigs', {
        userId: p.user || undefined,
        status: p.status || undefined,
        query: p.query || undefined,
        pagination: pagination(p.page, p.pageSize),
      }),
  });
}

export function useGigDetail(gigId?: string) {
  return useQuery({
    enabled: !!gigId,
    queryKey: ['gig', gigId],
    queryFn: () => rpc<{ gig: AdminGig }>('/admin.v1.AdminGigService/GetGigDetail', { gigId }),
  });
}

export function useGigActions(gigId?: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['gigs'] });
    if (gigId) qc.invalidateQueries({ queryKey: ['gig', gigId] });
  };

  const cancel = useMutation({
    mutationFn: (v: { gigId: string; reason: string }) =>
      rpc<{ gig: AdminGig }>('/admin.v1.AdminGigService/CancelGig', { gigId: v.gigId, reason: mkReason(v.reason) }),
    onSuccess: invalidate,
  });

  return { cancel };
}
