import * as React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, RotateCcw, Star, UserX } from 'lucide-react';
import { useProviderActions, useProviderDetail, type ModerateAction } from './queries';
import { useAuth } from '@/lib/auth';
import { formatNumber, initials, shortId, toNum } from '@/lib/format';
import type { AdminProviderSummary } from '@/lib/types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SheetBody, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { DetailRow, DetailSection, IdValue } from '@/components/data/detail';
import { ConfirmDialog } from '@/components/data/confirm-dialog';
import { PayoutAccountBadge, ProviderStatusBadge } from '@/components/status';
import { toast } from '@/components/ui/sonner';

const ACTION_LABELS: Record<ModerateAction, string> = {
  approve: 'Approve',
  suspend: 'Suspend',
  reinstate: 'Reinstate',
};

export function ProviderDetail({
  userId,
  fallback,
  categoryName,
}: {
  userId: string;
  /** Row data shown immediately while the detail RPC loads. */
  fallback?: AdminProviderSummary;
  categoryName: (id: string) => string;
}) {
  const { can } = useAuth();
  const { data, isLoading } = useProviderDetail(userId);
  const actions = useProviderActions(userId);
  const [action, setAction] = React.useState<ModerateAction | null>(null);

  const provider = data?.provider ?? fallback;

  if (isLoading && !provider) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>Provider</SheetTitle>
        </SheetHeader>
        <SheetBody className="space-y-3">
          <Skeleton className="h-12 w-48" />
          <Skeleton className="h-40 w-full" />
        </SheetBody>
      </>
    );
  }

  if (!provider) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>Provider</SheetTitle>
        </SheetHeader>
        <SheetBody>
          <p className="text-sm text-muted-foreground">Provider not found.</p>
        </SheetBody>
      </>
    );
  }

  const name = provider.displayName?.trim() || shortId(provider.userId, 12);
  const status = (provider.providerStatus || '').toUpperCase();
  const isSuspended = status.includes('SUSPENDED');

  async function runConfirm(reason: string) {
    if (!action || !provider) return;
    await actions.moderate.mutateAsync({ userId: provider.userId, action, reason });
    toast.success(`Provider ${action === 'approve' ? 'approved' : action === 'suspend' ? 'suspended' : 'reinstated'}`);
  }

  return (
    <>
      <SheetHeader>
        <div className="flex items-center gap-3 pr-8">
          <Avatar className="size-11">
            {provider.avatarUrl && <AvatarImage src={provider.avatarUrl} alt={name} />}
            <AvatarFallback>{initials(provider.displayName)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <SheetTitle className="truncate">{name}</SheetTitle>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <ProviderStatusBadge status={provider.providerStatus} />
              <PayoutAccountBadge status={provider.payoutAccountStatus} />
            </div>
          </div>
        </div>
      </SheetHeader>

      <SheetBody className="space-y-6">
        <DetailSection title="Profile">
          <div className="divide-y">
            <DetailRow label="User ID"><IdValue value={provider.userId} /></DetailRow>
            <DetailRow label="Headline">{provider.headline?.trim() || '—'}</DetailRow>
            <DetailRow label="Rating">
              <span className="inline-flex items-center gap-1">
                <Star className="size-3.5 text-warning" />
                {toNum(provider.avgRating) > 0 ? toNum(provider.avgRating).toFixed(2) : '—'}
              </span>
            </DetailRow>
            <DetailRow label="Completed bookings">{formatNumber(provider.completedBookingsCount)}</DetailRow>
          </div>
        </DetailSection>

        <DetailSection
          title="Categories"
          actions={
            <Button asChild variant="link" size="sm" className="h-auto p-0">
              <Link to="/catalog">Manage catalog →</Link>
            </Button>
          }
        >
          {provider.categoryIds && provider.categoryIds.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {provider.categoryIds.map((id) => (
                <Badge key={id} tone="muted">{categoryName(id)}</Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No categories assigned.</p>
          )}
        </DetailSection>
      </SheetBody>

      <SheetFooter className="flex-wrap">
        {can('providers.moderate') && (
          <>
            {isSuspended ? (
              <Button variant="outline" size="sm" onClick={() => setAction('reinstate')}>
                <RotateCcw /> Reinstate
              </Button>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={() => setAction('approve')}>
                  <CheckCircle2 /> Approve
                </Button>
                <Button variant="destructive" size="sm" onClick={() => setAction('suspend')}>
                  <UserX /> Suspend
                </Button>
              </>
            )}
          </>
        )}
      </SheetFooter>

      <ConfirmDialog
        open={action !== null}
        onOpenChange={(o) => !o && setAction(null)}
        title={action ? `${ACTION_LABELS[action]} provider` : ''}
        description={
          action === 'approve'
            ? `Approve ${name}? Their profile becomes visible in the catalog.`
            : action === 'suspend'
              ? `Suspend ${name}? They will be hidden and cannot take new bookings.`
              : action === 'reinstate'
                ? `Reinstate ${name}? Their profile becomes active again.`
                : ''
        }
        confirmLabel={action ? ACTION_LABELS[action] : 'Confirm'}
        destructive={action === 'suspend'}
        requireReason
        onConfirm={runConfirm}
      />
    </>
  );
}
