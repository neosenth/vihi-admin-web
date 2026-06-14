import * as React from 'react';
import { Link } from 'react-router-dom';
import { Ban, BadgeCheck, Eye, MonitorSmartphone, ShieldCheck, UserCheck } from 'lucide-react';
import { useUserActions, useUserDetail } from './queries';
import { useAuth } from '@/lib/auth';
import { cleanEnum, formatDate, formatDay, formatNumber, initials, maskContact } from '@/lib/format';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SheetBody, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { DetailRow, DetailSection, IdValue } from '@/components/data/detail';
import { ConfirmDialog } from '@/components/data/confirm-dialog';
import { UserStateBadge, VerificationStatusBadge } from '@/components/status';
import { toast } from '@/components/ui/sonner';

type ActionKind = 'ban' | 'unban' | 'revokeSessions' | 'revealContact';

export function UserDetail({ userId }: { userId: string }) {
  const { data, isLoading } = useUserDetail(userId);
  const { can } = useAuth();
  const actions = useUserActions(userId);
  const [action, setAction] = React.useState<ActionKind | null>(null);
  const [revealed, setRevealed] = React.useState<{ email?: string; phone?: string } | null>(null);

  const detail = data?.detail;
  const user = detail?.user;
  const summary = detail?.verificationSummary;

  if (isLoading || !user) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>User</SheetTitle>
        </SheetHeader>
        <SheetBody className="space-y-3">
          <Skeleton className="h-12 w-48" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </SheetBody>
      </>
    );
  }

  const email = revealed?.email ?? maskContact(user.email);
  const phone = revealed?.phone ?? maskContact(user.phone);

  async function runConfirm(reason: string) {
    if (!action || !user) return;
    if (action === 'ban') {
      await actions.ban.mutateAsync({ userId: user.id, reason });
      toast.success('User banned');
    } else if (action === 'unban') {
      await actions.unban.mutateAsync({ userId: user.id, reason });
      toast.success('User unbanned');
    } else if (action === 'revokeSessions') {
      const res = await actions.revokeSessions.mutateAsync({ userId: user.id, reason });
      toast.success(`Revoked ${formatNumber(res.revokedCount)} session(s)`);
    } else if (action === 'revealContact') {
      const res = await actions.revealContact.mutateAsync({ userId: user.id, reason });
      setRevealed(res);
      toast.success('Contact revealed (logged to audit)');
    }
  }

  const confirmConfig: Record<ActionKind, { title: string; description: string; confirmLabel: string; destructive?: boolean }> = {
    ban: { title: 'Ban user', description: `Ban ${user.username}? They will lose access immediately.`, confirmLabel: 'Ban user', destructive: true },
    unban: { title: 'Unban user', description: `Restore access for ${user.username}?`, confirmLabel: 'Unban user' },
    revokeSessions: { title: 'Revoke sessions', description: `Sign ${user.username} out of all devices?`, confirmLabel: 'Revoke sessions', destructive: true },
    revealContact: { title: 'Reveal contact', description: 'Revealing contact details is recorded in the audit log.', confirmLabel: 'Reveal' },
  };

  return (
    <>
      <SheetHeader>
        <div className="flex items-center gap-3 pr-8">
          <Avatar className="size-11">
            {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.username} />}
            <AvatarFallback>{initials(user.username)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <SheetTitle className="flex items-center gap-2">
              <span className="truncate">{user.username}</span>
              {user.verified && <BadgeCheck className="size-4 text-primary" />}
            </SheetTitle>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <UserStateBadge user={user} />
              <Badge tone="muted">{cleanEnum(user.role)}</Badge>
            </div>
          </div>
        </div>
      </SheetHeader>

      <SheetBody className="space-y-6">
        <DetailSection title="Profile">
          <div className="divide-y">
            <DetailRow label="User ID"><IdValue value={user.id} /></DetailRow>
            <DetailRow label="Email">{email || '—'}</DetailRow>
            <DetailRow label="Phone">{phone || '—'}</DetailRow>
            <DetailRow label="Name">{[user.firstName, user.lastName].filter(Boolean).join(' ') || '—'}</DetailRow>
            <DetailRow label="Country">{user.country || '—'}</DetailRow>
            <DetailRow label="Auth">{cleanEnum(user.authProvider)}</DetailRow>
            <DetailRow label="Followers">{formatNumber(user.followerCount)} · {formatNumber(user.followingCount)} following</DetailRow>
            <DetailRow label="Joined">{formatDay(user.createdAt)}</DetailRow>
            {user.isBanned && user.banReason && <DetailRow label="Ban reason">{user.banReason}</DetailRow>}
          </div>
        </DetailSection>

        <DetailSection
          title="Verification"
          actions={
            <Button asChild variant="link" size="sm" className="h-auto p-0">
              <Link to={`/verification/users/${user.id}`}>View attempts →</Link>
            </Button>
          }
        >
          {summary ? (
            <div className="divide-y">
              <DetailRow label="Selfie"><VerificationStatusBadge status={summary.selfieStatus} /></DetailRow>
              <DetailRow label="Aadhaar"><VerificationStatusBadge status={summary.governmentIdStatus} /></DetailRow>
              <DetailRow label="Badge">{cleanEnum(summary.badgeState)}</DetailRow>
              <DetailRow label="Gigs as pro">
                {summary.completedGigsAsProCount ?? 0}
                {summary.governmentIdRequiredAfterGigs ? ` / ${summary.governmentIdRequiredAfterGigs} before Aadhaar required` : ''}
              </DetailRow>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Summary not available. Open the verification view for attempt history.</p>
          )}
        </DetailSection>

        <DetailSection title="Activity">
          <div className="grid grid-cols-2 gap-3">
            <Link to={`/content?creator=${user.id}`} className="rounded-lg border bg-card p-3 transition-colors hover:border-primary/40">
              <div className="text-xs text-muted-foreground">Content</div>
              <div className="text-xl font-semibold">{detail?.contentCount != null ? formatNumber(detail.contentCount) : '—'}</div>
            </Link>
            <Link to={`/gigs?user=${user.id}`} className="rounded-lg border bg-card p-3 transition-colors hover:border-primary/40">
              <div className="text-xs text-muted-foreground">Gigs</div>
              <div className="text-xl font-semibold">{detail?.gigCount != null ? formatNumber(detail.gigCount) : '—'}</div>
            </Link>
          </div>
        </DetailSection>
      </SheetBody>

      <SheetFooter className="flex-wrap">
        {can('users.revealContact') && !revealed && (
          <Button variant="outline" size="sm" onClick={() => setAction('revealContact')}>
            <Eye /> Reveal contact
          </Button>
        )}
        {can('users.revokeSessions') && (
          <Button variant="outline" size="sm" onClick={() => setAction('revokeSessions')}>
            <MonitorSmartphone /> Revoke sessions
          </Button>
        )}
        {can('users.ban') &&
          (user.isBanned ? (
            <Button variant="outline" size="sm" onClick={() => setAction('unban')}>
              <UserCheck /> Unban
            </Button>
          ) : (
            <Button variant="destructive" size="sm" onClick={() => setAction('ban')}>
              <Ban /> Ban
            </Button>
          ))}
      </SheetFooter>

      <ConfirmDialog
        open={action !== null}
        onOpenChange={(v) => !v && setAction(null)}
        title={action ? confirmConfig[action].title : ''}
        description={action ? confirmConfig[action].description : ''}
        confirmLabel={action ? confirmConfig[action].confirmLabel : 'Confirm'}
        destructive={action ? confirmConfig[action].destructive : false}
        requireReason
        onConfirm={runConfirm}
      />
    </>
  );
}
