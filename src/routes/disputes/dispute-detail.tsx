import * as React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Undo2 } from 'lucide-react';
import { useDisputeActions } from './queries';
import { useAuth } from '@/lib/auth';
import { formatDate } from '@/lib/format';
import type { AdminDispute, AdminUserIdentity } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { SheetBody, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { DetailRow, DetailSection, IdValue } from '@/components/data/detail';
import { ConfirmDialog } from '@/components/data/confirm-dialog';
import { DisputeStatusBadge } from '@/components/status';
import { toast } from '@/components/ui/sonner';

type ResolveMode = 'refund' | 'release';

export function DisputeDetail({
  dispute,
  lookup,
}: {
  dispute: AdminDispute;
  lookup: (id?: string) => AdminUserIdentity | undefined;
}) {
  const { can } = useAuth();
  const actions = useDisputeActions(dispute.disputeId);
  const [mode, setMode] = React.useState<ResolveMode | null>(null);

  const open = dispute.status === 'DISPUTE_STATUS_OPEN';
  const raiser = lookup(dispute.raisedBy);

  async function runResolve(reason: string) {
    if (!mode) return;
    await actions.resolve.mutateAsync({
      disputeId: dispute.disputeId,
      approveRefund: mode === 'refund',
      reason,
    });
    toast.success(mode === 'refund' ? 'Dispute resolved — refunded client' : 'Dispute resolved — released to pro');
  }

  return (
    <>
      <SheetHeader>
        <div className="pr-8">
          <SheetTitle className="truncate">Dispute</SheetTitle>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <DisputeStatusBadge status={dispute.status} />
          </div>
        </div>
      </SheetHeader>

      <SheetBody className="space-y-6">
        <DetailSection title="Dispute">
          <div className="divide-y">
            <DetailRow label="Dispute ID"><IdValue value={dispute.disputeId} /></DetailRow>
            <DetailRow label="Payment">
              {dispute.paymentId ? (
                <Button asChild variant="link" size="sm" className="h-auto p-0">
                  <Link to={`/payments?selected=${dispute.paymentId}`}>View payment →</Link>
                </Button>
              ) : (
                '—'
              )}
            </DetailRow>
            <DetailRow label="Gig">
              {dispute.gigId ? (
                <Button asChild variant="link" size="sm" className="h-auto p-0">
                  <Link to={`/gigs?selected=${dispute.gigId}`}>View gig →</Link>
                </Button>
              ) : (
                '—'
              )}
            </DetailRow>
            <DetailRow label="Booking"><IdValue value={dispute.bookingId} /></DetailRow>
            <DetailRow label="Raised by">{raiser?.username ? `@${raiser.username}` : <IdValue value={dispute.raisedBy} />}</DetailRow>
            <DetailRow label="Created">{formatDate(dispute.createdAt)}</DetailRow>
            {dispute.resolvedAt ? <DetailRow label="Resolved">{formatDate(dispute.resolvedAt)}</DetailRow> : null}
            {dispute.resolvedBy ? <DetailRow label="Resolved by"><IdValue value={dispute.resolvedBy} /></DetailRow> : null}
          </div>
        </DetailSection>

        {dispute.reason && (
          <DetailSection title="Reason">
            <p className="whitespace-pre-wrap rounded-lg border bg-muted/30 p-3 text-sm">{dispute.reason}</p>
          </DetailSection>
        )}

        {dispute.evidenceUrls && dispute.evidenceUrls.length > 0 && (
          <DetailSection title={`Evidence (${dispute.evidenceUrls.length})`}>
            <ul className="space-y-1.5 text-sm">
              {dispute.evidenceUrls.map((url, i) => (
                <li key={i} className="truncate">
                  <a href={url} target="_blank" rel="noreferrer" className="text-primary underline-offset-4 hover:underline">
                    Evidence {i + 1}
                  </a>
                </li>
              ))}
            </ul>
          </DetailSection>
        )}
      </SheetBody>

      <SheetFooter className="flex-wrap">
        {can('payments.resolveDispute') && open && (
          <>
            <Button variant="outline" size="sm" onClick={() => setMode('release')}>
              <CheckCircle2 /> Release to pro
            </Button>
            <Button variant="destructive" size="sm" onClick={() => setMode('refund')}>
              <Undo2 /> Refund client
            </Button>
          </>
        )}
      </SheetFooter>

      <ConfirmDialog
        open={mode !== null}
        onOpenChange={(o) => !o && setMode(null)}
        title={mode === 'refund' ? 'Refund the client' : 'Release to the pro'}
        description={
          mode === 'refund'
            ? 'Resolve this dispute in the client’s favour and refund their payment. This cannot be undone.'
            : 'Resolve this dispute in the pro’s favour and release the held funds to them. This cannot be undone.'
        }
        confirmLabel={mode === 'refund' ? 'Refund client' : 'Release to pro'}
        destructive={mode === 'refund'}
        requireReason
        onConfirm={runResolve}
      />
    </>
  );
}
