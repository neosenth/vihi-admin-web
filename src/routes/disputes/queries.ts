import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pagination, rpc, type PageInfo } from '@/lib/rpc';
import type { AdminDispute, AdminPayment, AdminUserIdentity, MutationReason } from '@/lib/types';

const SVC = '/admin.v1.AdminPaymentService';

export type DisputeListParams = { status: string; page: number; pageSize: number };

function mkReason(reason: string, code = 'dispute_resolution'): MutationReason {
  return { reasonCode: code, reason };
}

export function useDisputes(p: DisputeListParams) {
  return useQuery({
    queryKey: ['disputes', p],
    placeholderData: keepPreviousData,
    queryFn: () =>
      rpc<{ disputes: AdminDispute[]; pagination?: PageInfo; users?: AdminUserIdentity[] }>(`${SVC}/ListDisputes`, {
        statusFilter: p.status || undefined,
        pagination: pagination(p.page, p.pageSize),
      }),
  });
}

export function useDisputeActions(disputeId?: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['disputes'] });
    qc.invalidateQueries({ queryKey: ['payments'] });
    if (disputeId) qc.invalidateQueries({ queryKey: ['dispute', disputeId] });
  };

  // approveRefund=true => refund the client; false => release escrow to the pro.
  const resolve = useMutation({
    mutationFn: (v: { disputeId: string; approveRefund: boolean; reason: string }) =>
      rpc<{ dispute: AdminDispute; payment?: AdminPayment }>(`${SVC}/ResolveDispute`, {
        disputeId: v.disputeId,
        approveRefund: v.approveRefund,
        reason: mkReason(v.reason),
      }),
    onSuccess: invalidate,
  });

  return { resolve };
}
