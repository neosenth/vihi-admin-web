import * as React from 'react';
import { CheckCircle2, PauseCircle, PlayCircle, RotateCcw, Star, UserX } from 'lucide-react';
import { useProviderActions, useProviderDetail, type ModerateAction } from './queries';
import { ProviderCatalogue } from './provider-catalogue';
import { useAuth } from '@/lib/auth';
import { formatNumber, initials, shortId, toNum } from '@/lib/format';
import type { AdminProviderSummary, AdminServiceCategory } from '@/lib/types';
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

function serviceAreaText(p: AdminProviderSummary): string {
  const a = p.serviceArea;
  if (!a || (!a.city && !a.radiusKm)) return '—';
  const parts: string[] = [];
  if (a.city) parts.push(a.city);
  if (a.radiusKm) parts.push(`${a.radiusKm} km radius`);
  return parts.join(' · ') || '—';
}

export function ProviderDetail({
  userId,
  fallback,
  categoryName,
  categories,
}: {
  userId: string;
  /** Row data shown immediately while the detail RPC loads. */
  fallback?: AdminProviderSummary;
  categoryName: (id: string) => string;
  /** Full category list (for the catalogue editor's subcategory picker). */
  categories: AdminServiceCategory[];
}) {
  const { can } = useAuth();
  const { data, isLoading } = useProviderDetail(userId);
  const actions = useProviderActions(userId);
  const [action, setAction] = React.useState<ModerateAction | null>(null);
  // null = closed; true/false = confirm setting accepting_bookings to that value.
  const [toggleTo, setToggleTo] = React.useState<boolean | null>(null);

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
  const status = (provider.providerStatus || '').toLowerCase();
  const isSuspended = status === 'suspended';
  const isPending = status === 'pending';
  const isLive = status === 'live';
  const canModerate = can('providers.moderate');

  async function runConfirm(reason: string) {
    if (!action || !provider) return;
    await actions.moderate.mutateAsync({ userId: provider.userId, action, reason });
    toast.success(`Provider ${action === 'approve' ? 'approved' : action === 'suspend' ? 'suspended' : 'reinstated'}`);
  }

  async function runToggle(reason: string) {
    if (toggleTo === null || !provider) return;
    await actions.setAcceptingBookings.mutateAsync({ userId: provider.userId, acceptingBookings: toggleTo, reason });
    toast.success(toggleTo ? 'Provider brought online' : 'Provider taken offline');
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
            <DetailRow label="Service area">{serviceAreaText(provider)}</DetailRow>
            <DetailRow label="Accepting bookings">
              <Badge tone={provider.acceptingBookings ? 'success' : 'muted'} dot>
                {provider.acceptingBookings ? 'Online' : 'Offline'}
              </Badge>
            </DetailRow>
            <DetailRow label="Rating">
              <span className="inline-flex items-center gap-1">
                <Star className="size-3.5 text-warning" />
                {toNum(provider.avgRating) > 0 ? toNum(provider.avgRating).toFixed(2) : '—'}
                {toNum(provider.totalReviews) > 0 && (
                  <span className="text-muted-foreground">
                    ({formatNumber(provider.totalReviews)} review{toNum(provider.totalReviews) === 1 ? '' : 's'})
                  </span>
                )}
              </span>
            </DetailRow>
            <DetailRow label="Completed bookings">{formatNumber(provider.completedBookingsCount)}</DetailRow>
            {provider.statusReason?.trim() && (
              <DetailRow label="Moderation note">{provider.statusReason}</DetailRow>
            )}
          </div>
        </DetailSection>

        {provider.bioLong?.trim() && (
          <DetailSection title="Bio">
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">{provider.bioLong}</p>
          </DetailSection>
        )}

        <DetailSection title="Categories">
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

        <ProviderCatalogue userId={provider.userId} categories={categories} categoryName={categoryName} />
      </SheetBody>

      <SheetFooter className="flex-wrap">
        {canModerate && (
          <>
            {isSuspended && (
              <Button variant="outline" size="sm" onClick={() => setAction('reinstate')}>
                <RotateCcw /> Reinstate
              </Button>
            )}
            {isPending && (
              <Button variant="outline" size="sm" onClick={() => setAction('approve')}>
                <CheckCircle2 /> Approve
              </Button>
            )}
            {/* Take a LIVE provider on/offline without suspending. */}
            {isLive &&
              (provider.acceptingBookings ? (
                <Button variant="outline" size="sm" onClick={() => setToggleTo(false)}>
                  <PauseCircle /> Take offline
                </Button>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setToggleTo(true)}>
                  <PlayCircle /> Bring online
                </Button>
              ))}
            {(isPending || isLive) && (
              <Button variant="destructive" size="sm" onClick={() => setAction('suspend')}>
                <UserX /> Suspend
              </Button>
            )}
            {!isSuspended && !isPending && !isLive && (
              <p className="text-xs text-muted-foreground">Provider hasn’t submitted for review yet.</p>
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
            ? `Approve ${name}? Their profile goes live and becomes bookable in the catalog.`
            : action === 'suspend'
              ? `Suspend ${name}? They will be hidden and cannot take new bookings.`
              : action === 'reinstate'
                ? `Reinstate ${name}? Their profile becomes live again.`
                : ''
        }
        confirmLabel={action ? ACTION_LABELS[action] : 'Confirm'}
        destructive={action === 'suspend'}
        requireReason
        onConfirm={runConfirm}
      />

      <ConfirmDialog
        open={toggleTo !== null}
        onOpenChange={(o) => !o && setToggleTo(null)}
        title={toggleTo ? 'Bring provider online' : 'Take provider offline'}
        description={
          toggleTo
            ? `Bring ${name} online? They will appear in discovery and can take bookings.`
            : `Take ${name} offline? They stay live but won’t appear in discovery until brought back online.`
        }
        confirmLabel={toggleTo ? 'Bring online' : 'Take offline'}
        requireReason
        onConfirm={runToggle}
      />
    </>
  );
}
