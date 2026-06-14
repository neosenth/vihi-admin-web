import * as React from 'react';
import { Link } from 'react-router-dom';
import { Ban } from 'lucide-react';
import { useGigActions, useGigDetail } from './queries';
import { useAuth } from '@/lib/auth';
import { formatDate, formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { SheetBody, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { DetailRow, DetailSection, IdValue } from '@/components/data/detail';
import { ConfirmDialog } from '@/components/data/confirm-dialog';
import { GigStatusBadge } from '@/components/status';
import { toast } from '@/components/ui/sonner';

export function GigDetail({ gigId }: { gigId: string }) {
  const { data, isLoading } = useGigDetail(gigId);
  const { can } = useAuth();
  const actions = useGigActions(gigId);
  const [confirming, setConfirming] = React.useState(false);

  const gig = data?.gig;

  if (isLoading || !gig) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>Gig</SheetTitle>
        </SheetHeader>
        <SheetBody className="space-y-3">
          <Skeleton className="h-12 w-48" />
          <Skeleton className="h-40 w-full" />
        </SheetBody>
      </>
    );
  }

  const cancellable = gig.status === 'GIG_STATUS_OPEN' || gig.status === 'GIG_STATUS_HIRED';

  async function runConfirm(reason: string) {
    if (!gig) return;
    await actions.cancel.mutateAsync({ gigId: gig.gigId, reason });
    toast.success('Gig cancelled');
  }

  return (
    <>
      <SheetHeader>
        <div className="pr-8">
          <SheetTitle className="truncate">{gig.title || 'Gig'}</SheetTitle>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <GigStatusBadge status={gig.status} />
          </div>
        </div>
      </SheetHeader>

      <SheetBody className="space-y-6">
        <DetailSection title="Gig">
          <div className="divide-y">
            <DetailRow label="Gig ID"><IdValue value={gig.gigId} /></DetailRow>
            <DetailRow label="Client"><IdValue value={gig.clientId} /></DetailRow>
            <DetailRow label="Content">
              {gig.contentId ? (
                <Button asChild variant="link" size="sm" className="h-auto p-0">
                  <Link to={`/content?selected=${gig.contentId}`}>View content →</Link>
                </Button>
              ) : (
                '—'
              )}
            </DetailRow>
            <DetailRow label="Currency">{gig.currency || '—'}</DetailRow>
            <DetailRow label="Estimated price">{formatMoney(gig.estimatedPrice, gig.currency)}</DetailRow>
            <DetailRow label="Accepted price">{gig.acceptedPrice ? formatMoney(gig.acceptedPrice, gig.currency) : '—'}</DetailRow>
            <DetailRow label="Created">{formatDate(gig.createdAt)}</DetailRow>
            <DetailRow label="Updated">{formatDate(gig.updatedAt)}</DetailRow>
          </div>
        </DetailSection>
      </SheetBody>

      <SheetFooter className="flex-wrap">
        {can('gigs.cancel') && cancellable && (
          <Button variant="destructive" size="sm" onClick={() => setConfirming(true)}>
            <Ban /> Cancel gig
          </Button>
        )}
      </SheetFooter>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Cancel gig"
        description={`Cancel "${gig.title || gig.gigId}"? This cannot be undone.`}
        confirmLabel="Cancel gig"
        destructive
        requireReason
        onConfirm={runConfirm}
      />
    </>
  );
}
