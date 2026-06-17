import * as React from 'react';
import { Link } from 'react-router-dom';
import { RotateCw, Undo2 } from 'lucide-react';
import { usePaymentActions, usePaymentDetail } from './queries';
import { useAuth } from '@/lib/auth';
import { cleanEnum, formatDate, formatMoney } from '@/lib/format';
import type { AdminLedgerEntry, AdminPayout } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { SheetBody, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { DetailRow, DetailSection, IdValue } from '@/components/data/detail';
import { ConfirmDialog } from '@/components/data/confirm-dialog';
import { PaymentStatusBadge, PayoutStatusBadge } from '@/components/status';
import { toast } from '@/components/ui/sonner';

export function PaymentDetail({ paymentId }: { paymentId: string }) {
  const { data, isLoading } = usePaymentDetail(paymentId);
  const { can } = useAuth();
  const actions = usePaymentActions(paymentId);
  const [refunding, setRefunding] = React.useState(false);

  const payment = data?.payment;
  const ledger = data?.ledger ?? [];
  const payouts = data?.payouts ?? [];

  if (isLoading || !payment) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>Payment</SheetTitle>
        </SheetHeader>
        <SheetBody className="space-y-3">
          <Skeleton className="h-12 w-48" />
          <Skeleton className="h-40 w-full" />
        </SheetBody>
      </>
    );
  }

  // Only money still in escrow / paid out can be clawed back.
  const refundable =
    payment.status === 'INTERNAL_PAYMENT_STATUS_HELD' ||
    payment.status === 'INTERNAL_PAYMENT_STATUS_AUTHORIZED' ||
    payment.status === 'INTERNAL_PAYMENT_STATUS_RELEASED' ||
    payment.status === 'INTERNAL_PAYMENT_STATUS_PAID_OUT';

  async function runRefund(reason: string) {
    if (!payment) return;
    // amountMinor 0 = full refund.
    await actions.forceRefund.mutateAsync({ paymentId: payment.paymentId, amountMinor: 0, reason });
    toast.success('Refund issued');
  }

  return (
    <>
      <SheetHeader>
        <div className="pr-8">
          <SheetTitle className="truncate">{formatMoney(payment.amountMinor, payment.currency)}</SheetTitle>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <PaymentStatusBadge status={payment.status} />
            {payment.type && <span className="text-xs text-muted-foreground">{cleanEnum(payment.type)}</span>}
          </div>
        </div>
      </SheetHeader>

      <SheetBody className="space-y-6">
        <DetailSection title="Payment">
          <div className="divide-y">
            <DetailRow label="Payment ID"><IdValue value={payment.paymentId} /></DetailRow>
            <DetailRow label="Booking"><IdValue value={payment.bookingId} /></DetailRow>
            <DetailRow label="Gig">
              {payment.gigId ? (
                <Button asChild variant="link" size="sm" className="h-auto p-0">
                  <Link to={`/gigs?selected=${payment.gigId}`}>View gig →</Link>
                </Button>
              ) : (
                '—'
              )}
            </DetailRow>
            <DetailRow label="Payer"><IdValue value={payment.payerId} /></DetailRow>
            <DetailRow label="Payee"><IdValue value={payment.payeeId} /></DetailRow>
            <DetailRow label="Provider">{payment.provider || '—'}</DetailRow>
            <DetailRow label="Amount">{formatMoney(payment.amountMinor, payment.currency)}</DetailRow>
            <DetailRow label="Platform fee">{formatMoney(payment.platformFeeMinor, payment.currency)}</DetailRow>
            <DetailRow label="Created">{formatDate(payment.createdAt)}</DetailRow>
            <DetailRow label="Updated">{formatDate(payment.updatedAt)}</DetailRow>
          </div>
        </DetailSection>

        <DetailSection title={`Ledger (${ledger.length})`}>
          {ledger.length ? (
            <div className="overflow-hidden rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Account</th>
                    <th className="px-3 py-2 text-left font-medium">Type</th>
                    <th className="px-3 py-2 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {ledger.map((e) => (
                    <LedgerRow key={e.id} entry={e} />
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No ledger entries.</p>
          )}
        </DetailSection>

        <DetailSection title={`Payouts (${payouts.length})`}>
          {payouts.length ? (
            <div className="space-y-2">
              {payouts.map((p) => (
                <PayoutCard key={p.payoutId} payout={p} paymentId={paymentId} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No payouts.</p>
          )}
        </DetailSection>
      </SheetBody>

      <SheetFooter className="flex-wrap">
        {can('payments.forceRefund') && refundable && (
          <Button variant="destructive" size="sm" onClick={() => setRefunding(true)}>
            <Undo2 /> Force refund
          </Button>
        )}
      </SheetFooter>

      <ConfirmDialog
        open={refunding}
        onOpenChange={setRefunding}
        title="Force refund"
        description={`Refund the full amount (${formatMoney(payment.amountMinor, payment.currency)}) to the payer? This cannot be undone.`}
        confirmLabel="Issue refund"
        destructive
        requireReason
        onConfirm={runRefund}
      />
    </>
  );
}

function LedgerRow({ entry }: { entry: AdminLedgerEntry }) {
  const credit = entry.direction?.toLowerCase().includes('credit');
  return (
    <tr>
      <td className="px-3 py-2 font-mono text-xs">{entry.account || '—'}</td>
      <td className="px-3 py-2 text-muted-foreground">{cleanEnum(entry.entryType)}</td>
      <td className="px-3 py-2 text-right tabular-nums">
        <span className={credit ? 'text-success' : 'text-destructive'}>
          {credit ? '+' : '−'}
          {formatMoney(entry.amountMinor, entry.currency)}
        </span>
      </td>
    </tr>
  );
}

function PayoutCard({ payout, paymentId }: { payout: AdminPayout; paymentId: string }) {
  const { can } = useAuth();
  const actions = usePaymentActions(paymentId);
  const [confirming, setConfirming] = React.useState(false);

  // Only failed payouts can be retried.
  const retryable = payout.status === 'INTERNAL_PAYMENT_STATUS_FAILED';

  async function runRetry(reason: string) {
    await actions.retryPayout.mutateAsync({ payoutId: payout.payoutId, reason });
    toast.success('Payout retry queued');
  }

  return (
    <div className="rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-medium tabular-nums">{formatMoney(payout.netMinor, payout.currency)}</div>
          <div className="truncate font-mono text-xs text-muted-foreground">{payout.payoutId}</div>
        </div>
        <PayoutStatusBadge status={payout.status} />
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
        <span>Paid out {payout.paidOutAt ? formatDate(payout.paidOutAt) : '—'}</span>
        {can('payments.retryPayout') && retryable && (
          <Button variant="outline" size="sm" onClick={() => setConfirming(true)}>
            <RotateCw /> Retry
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Retry payout"
        description={`Retry payout of ${formatMoney(payout.netMinor, payout.currency)} to the pro?`}
        confirmLabel="Retry payout"
        requireReason
        onConfirm={runRetry}
      />
    </div>
  );
}
