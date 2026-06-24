import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { type ColumnDef } from '@tanstack/react-table';
import { ArrowLeft, ExternalLink, ScanFace, IdCard, Eye } from 'lucide-react';
import { useRevokeVerification, useUserVerification } from './queries';
import { AttemptEvidenceSheet } from './attempt-evidence-sheet';
import { useAuth } from '@/lib/auth';
import type { UserVerificationSummary, VerificationAttempt } from '@/lib/types';
import { cleanEnum, formatDate, formatRelative, getReasonLabel, shortId } from '@/lib/format';
import { PageHeader } from '@/components/data/page-header';
import { DataTable } from '@/components/data/data-table';
import { EmptyState } from '@/components/data/empty-state';
import { ConfirmDialog } from '@/components/data/confirm-dialog';
import { VerificationStatusBadge } from '@/components/status';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { DetailRow } from '@/components/data/detail';
import { toast } from '@/components/ui/sonner';

const VERIFIED = 'VERIFICATION_STATUS_VERIFIED';

type RevokeTarget = 'selfie' | 'aadhaar' | 'both';

export function VerificationUserPage() {
  const { userId = '' } = useParams();
  const { summary, attempts, isLoading } = useUserVerification(userId);
  const { can } = useAuth();
  const revoke = useRevokeVerification(userId);
  const [target, setTarget] = React.useState<RevokeTarget | null>(null);
  const [evidenceAttemptId, setEvidenceAttemptId] = React.useState<string | null>(null);

  const selfieVerified = summary?.selfieStatus === VERIFIED;
  const aadhaarVerified = summary?.governmentIdStatus === VERIFIED;
  const canRevoke = can('verification.revoke');
  const canViewEvidence = can('verification.viewEvidence');

  async function runConfirm(reason: string) {
    if (!target) return;
    await revoke.mutateAsync({ target, reason });
    toast.success(target === 'both' ? 'Verification revoked' : `Revoked ${target}`);
  }

  const columns = React.useMemo<ColumnDef<VerificationAttempt>[]>(
    () => [
      { id: 'type', header: 'Type', enableSorting: false, cell: ({ row }) => <Badge tone="muted">{cleanEnum(row.original.verificationType)}</Badge> },
      { id: 'status', header: 'Status', enableSorting: false, cell: ({ row }) => <VerificationStatusBadge status={row.original.status} /> },
      { id: 'provider', header: 'Provider', enableSorting: false, cell: ({ row }) => <span className="text-sm">{cleanEnum(row.original.provider)}</span> },
      {
        id: 'reason',
        header: 'Reason',
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">{getReasonLabel(row.original.reasonCode, row.original.failureMessage)}</span>
        ),
      },
      { id: 'created', header: 'Created', accessorFn: (a) => Number(a.createdAt || 0), cell: ({ row }) => formatRelative(row.original.createdAt) },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <div>
        <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2 text-muted-foreground">
          <Link to="/verification">
            <ArrowLeft /> Back to attempts
          </Link>
        </Button>
        <PageHeader
          title="User verification"
          description={<span className="font-mono text-xs">{shortId(userId, 16)}</span>}
          actions={
            <Button asChild variant="outline" size="sm">
              <Link to={`/users?selected=${userId}`}>
                Open user <ExternalLink />
              </Link>
            </Button>
          }
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <StatusCard
          icon={ScanFace}
          title="Selfie liveness"
          status={summary?.selfieStatus}
          loading={isLoading}
          rows={[
            ['Verified', summary?.selfieVerifiedAt ? formatDate(summary.selfieVerifiedAt) : '—'],
            ['Failed attempts', String(summary?.selfieFailedAttemptCount ?? 0)],
            summary?.selfieCooldownUntil ? ['Cooldown until', formatDate(summary.selfieCooldownUntil)] : ['Attempt', shortId(summary?.selfieAttemptId)],
          ]}
          action={
            <div className="flex flex-wrap gap-2">
              {canViewEvidence && summary?.selfieAttemptId && (
                <Button variant="secondary" size="sm" onClick={() => setEvidenceAttemptId(summary.selfieAttemptId!)}>
                  <Eye /> View evidence
                </Button>
              )}
              {canRevoke && (
                <Button variant="outline" size="sm" disabled={!selfieVerified} onClick={() => setTarget('selfie')}>
                  Revoke selfie
                </Button>
              )}
            </div>
          }
        />
        <StatusCard
          icon={IdCard}
          title="Aadhaar (Government ID)"
          status={summary?.governmentIdStatus}
          loading={isLoading}
          rows={[
            ['Verified', summary?.governmentIdVerifiedAt ? formatDate(summary.governmentIdVerifiedAt) : '—'],
            ['ID type', cleanEnum(summary?.governmentIdType || 'GOVERNMENT_ID_TYPE_AADHAAR')],
            ['Attempt', shortId(summary?.governmentIdAttemptId)],
          ]}
          action={
            <div className="flex flex-wrap gap-2">
              {canViewEvidence && summary?.governmentIdAttemptId && (
                <Button variant="secondary" size="sm" onClick={() => setEvidenceAttemptId(summary.governmentIdAttemptId!)}>
                  <Eye /> View Digio data
                </Button>
              )}
              {canRevoke && (
                <Button variant="outline" size="sm" disabled={!aadhaarVerified} onClick={() => setTarget('aadhaar')}>
                  Revoke Aadhaar
                </Button>
              )}
            </div>
          }
        />
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
            <span className="text-muted-foreground">
              Badge: <span className="font-medium text-foreground">{cleanEnum(summary?.badgeState || 'VERIFICATION_BADGE_STATE_NONE')}</span>
            </span>
            <span className="text-muted-foreground">
              Services as pro:{' '}
              <span className="font-medium text-foreground">
                {summary?.completedServicesAsProCount ?? 0}
                {summary?.governmentIdRequiredAfterServices ? ` / ${summary.governmentIdRequiredAfterServices} before Aadhaar required` : ''}
              </span>
            </span>
          </div>
          {canRevoke && (
            <Button variant="destructive" size="sm" disabled={!selfieVerified && !aadhaarVerified} onClick={() => setTarget('both')}>
              Revoke
            </Button>
          )}
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Attempt history</h3>
        <DataTable
          columns={columns}
          data={attempts}
          loading={isLoading}
          getRowId={(a) => a.id}
          onRowClick={canViewEvidence ? (a) => setEvidenceAttemptId(a.id) : undefined}
          emptyState={<EmptyState title="No attempts" description="This user has no verification attempts." />}
        />
      </div>

      <AttemptEvidenceSheet attemptId={evidenceAttemptId} onOpenChange={(v) => !v && setEvidenceAttemptId(null)} />

      <ConfirmDialog
        open={target !== null}
        onOpenChange={(v) => !v && setTarget(null)}
        title={target === 'both' ? 'Revoke verification' : target === 'aadhaar' ? 'Revoke Aadhaar' : 'Revoke selfie'}
        description={
          target === 'both'
            ? 'This revokes the user’s selfie and Aadhaar verification. They lose all verification badges and may need to re-verify. Recorded in the audit log.'
            : 'The user will lose this verification badge and may need to re-verify. Recorded in the audit log.'
        }
        confirmLabel="Revoke"
        destructive
        requireReason
        onConfirm={runConfirm}
      />
    </div>
  );
}

function StatusCard({
  icon: Icon,
  title,
  status,
  rows,
  action,
  loading,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  status?: string;
  rows: [string, string][];
  action?: React.ReactNode;
  loading?: boolean;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon className="size-4 text-muted-foreground" />
          {title}
        </CardTitle>
        {loading ? <Skeleton className="h-5 w-16" /> : <VerificationStatusBadge status={status} />}
      </CardHeader>
      <CardContent className="space-y-0 divide-y">
        {rows.map(([label, value]) => (
          <DetailRow key={label} label={label}>
            {value}
          </DetailRow>
        ))}
        {action && <div className="pt-3">{action}</div>}
      </CardContent>
    </Card>
  );
}
