import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pagination, rpc, type PageInfo } from '@/lib/rpc';
import type { AdminLedgerEntry, AdminPayment, AdminPayout, AdminUserIdentity, MutationReason } from '@/lib/types';

const SVC = '/admin.v1.AdminPaymentService';

export type PaymentListParams = { query: string; status: string; page: number; pageSize: number };

function mkReason(reason: string, code = 'manual_review'): MutationReason {
  return { reasonCode: code, reason };
}

export function usePayments(p: PaymentListParams) {
  return useQuery({
    queryKey: ['payments', p],
    placeholderData: keepPreviousData,
    queryFn: () =>
      rpc<{ payments: AdminPayment[]; pagination?: PageInfo; users?: AdminUserIdentity[] }>(`${SVC}/ListPayments`, {
        query: p.query || undefined,
        statusFilter: p.status || undefined,
        pagination: pagination(p.page, p.pageSize),
      }),
  });
}

export function usePaymentDetail(paymentId?: string) {
  return useQuery({
    enabled: !!paymentId,
    queryKey: ['payment', paymentId],
    queryFn: () =>
      rpc<{ payment: AdminPayment; ledger?: AdminLedgerEntry[]; payouts?: AdminPayout[] }>(`${SVC}/GetPaymentDetail`, {
        paymentId,
      }),
  });
}

export function usePaymentActions(paymentId?: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['payments'] });
    qc.invalidateQueries({ queryKey: ['payouts'] });
    if (paymentId) qc.invalidateQueries({ queryKey: ['payment', paymentId] });
  };

  // amountMinor 0 = full refund (per ForceRefundRequest).
  const forceRefund = useMutation({
    mutationFn: (v: { paymentId: string; amountMinor?: number; reason: string }) =>
      rpc<{ payment: AdminPayment }>(`${SVC}/ForceRefund`, {
        paymentId: v.paymentId,
        amountMinor: v.amountMinor ?? 0,
        reason: mkReason(v.reason, 'force_refund'),
      }),
    onSuccess: invalidate,
  });

  const retryPayout = useMutation({
    mutationFn: (v: { payoutId: string; reason: string }) =>
      rpc<{ payout: AdminPayout }>(`${SVC}/RetryPayout`, {
        payoutId: v.payoutId,
        reason: mkReason(v.reason, 'retry_payout'),
      }),
    onSuccess: invalidate,
  });

  return { forceRefund, retryPayout };
}

// ---- platform operations: the cutover sweep ---------------------------------

export function useCancelInFlightBookings() {
  const qc = useQueryClient();
  return useMutation({
    // AdminPaymentService.CancelInFlightBookings cancels in-flight bookings
    // (booking/v1 served by booking-service).
    mutationFn: (v: { reason: string }) =>
      rpc<{ cancelledCount?: string | number }>(`${SVC}/CancelInFlightBookings`, {
        reason: mkReason(v.reason, 'cutover_cancel'),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments'] });
    },
  });
}
