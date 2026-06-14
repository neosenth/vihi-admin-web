import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { type ColumnDef } from '@tanstack/react-table';
import { BadgeCheck, Info, RefreshCw } from 'lucide-react';
import { useVerificationAttempts } from './queries';
import type { VerificationAttempt } from '@/lib/types';
import { useUrlState } from '@/lib/use-url-state';
import { totalItems } from '@/lib/rpc';
import { cleanEnum, formatRelative } from '@/lib/format';
import { PageHeader } from '@/components/data/page-header';
import { DataTable } from '@/components/data/data-table';
import { Pagination } from '@/components/data/pagination';
import { SearchInput } from '@/components/data/search-input';
import { EmptyState } from '@/components/data/empty-state';
import { IdentityCell, identityLookup } from '@/components/data/identity-cell';
import { VerificationStatusBadge } from '@/components/status';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const PAGE_SIZE = 25;

export function VerificationPage() {
  const navigate = useNavigate();
  const { get, getNum, set } = useUrlState();
  const userId = get('user');
  const type = get('type');
  const status = get('status');
  const page = getNum('page', 1);

  const { data, isLoading, isFetching, refetch } = useVerificationAttempts({ userId, type, status, page, pageSize: PAGE_SIZE });
  const attempts = data?.attempts ?? [];
  const total = totalItems(data?.pagination, attempts.length);
  const lookup = React.useMemo(() => identityLookup(data?.users), [data?.users]);

  const columns = React.useMemo<ColumnDef<VerificationAttempt>[]>(
    () => [
      {
        id: 'user',
        header: 'User',
        enableSorting: false,
        cell: ({ row }) => {
          const u = lookup(row.original.userId);
          return <IdentityCell username={u?.username} name={u?.displayName} avatarUrl={u?.avatarUrl} fallbackId={row.original.userId} />;
        },
      },
      { id: 'type', header: 'Type', enableSorting: false, cell: ({ row }) => <Badge tone="muted">{cleanEnum(row.original.verificationType)}</Badge> },
      { id: 'status', header: 'Status', enableSorting: false, cell: ({ row }) => <VerificationStatusBadge status={row.original.status} /> },
      { id: 'provider', header: 'Provider', enableSorting: false, cell: ({ row }) => <span className="text-sm">{cleanEnum(row.original.provider)}</span> },
      {
        id: 'confidence',
        header: 'Confidence',
        accessorFn: (a) => a.confidenceScore ?? 0,
        cell: ({ row }) => (row.original.confidenceScore ? `${Math.round((row.original.confidenceScore as number) * (row.original.confidenceScore <= 1 ? 100 : 1))}%` : '—'),
      },
      {
        id: 'created',
        header: 'Created',
        accessorFn: (a) => Number(a.createdAt || 0),
        cell: ({ row }) => formatRelative(row.original.createdAt),
      },
    ],
    [lookup],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Verification"
        description={`${total.toLocaleString()} attempts`}
        actions={
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </Button>
        }
      />

      <div className="flex items-start gap-2 rounded-lg border border-info/30 bg-info/10 p-3 text-sm text-info">
        <Info className="mt-0.5 size-4 shrink-0" />
        <p>
          Selfie and Aadhaar checks are decided automatically by the verification pipeline. Staff can <strong>revoke</strong> a
          verification from a user’s detail view, but cannot manually approve or reject attempts.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={userId} onChange={(v) => set({ user: v, page: 1 })} placeholder="Filter by user ID" />
        <FilterSelect
          value={type || 'all'}
          onChange={(v) => set({ type: v === 'all' ? '' : v, page: 1 })}
          options={[
            ['all', 'All types'],
            ['VERIFICATION_TYPE_SELFIE_LIVENESS', 'Selfie liveness'],
            ['VERIFICATION_TYPE_GOVERNMENT_ID', 'Government ID'],
          ]}
        />
        <FilterSelect
          value={status || 'all'}
          onChange={(v) => set({ status: v === 'all' ? '' : v, page: 1 })}
          options={[
            ['all', 'All statuses'],
            ['VERIFICATION_STATUS_VERIFIED', 'Verified'],
            ['VERIFICATION_STATUS_PENDING', 'Pending'],
            ['VERIFICATION_STATUS_PROCESSING', 'Processing'],
            ['VERIFICATION_STATUS_FAILED', 'Failed'],
            ['VERIFICATION_STATUS_EXPIRED', 'Expired'],
            ['VERIFICATION_STATUS_REVOKED', 'Revoked'],
          ]}
        />
      </div>

      <DataTable
        columns={columns}
        data={attempts}
        loading={isLoading}
        getRowId={(a) => a.id}
        onRowClick={(a) => navigate(`/verification/users/${a.userId}`)}
        emptyState={<EmptyState icon={BadgeCheck} title="No attempts found" description="Try adjusting your filters." />}
      />
      <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={(p) => set({ page: p })} />
    </div>
  );
}

function FilterSelect({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-48">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(([v, l]) => (
          <SelectItem key={v} value={v}>
            {l}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
