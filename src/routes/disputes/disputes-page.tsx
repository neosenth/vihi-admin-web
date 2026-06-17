import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { Gavel, RefreshCw } from 'lucide-react';
import { useDisputes } from './queries';
import { DisputeDetail } from './dispute-detail';
import type { AdminDispute } from '@/lib/types';
import { useUrlState } from '@/lib/use-url-state';
import { totalItems } from '@/lib/rpc';
import { formatDay, formatNumber, formatRelative, shortId } from '@/lib/format';
import { PageHeader } from '@/components/data/page-header';
import { DataTable } from '@/components/data/data-table';
import { Pagination } from '@/components/data/pagination';
import { EmptyState } from '@/components/data/empty-state';
import { IdentityCell, identityLookup } from '@/components/data/identity-cell';
import { DisputeStatusBadge } from '@/components/status';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent } from '@/components/ui/sheet';

const PAGE_SIZE = 25;

const STATUS_OPTIONS: [string, string][] = [
  ['all', 'All statuses'],
  ['DISPUTE_STATUS_OPEN', 'Open'],
  ['DISPUTE_STATUS_RESOLVED_REFUND', 'Resolved — refund'],
  ['DISPUTE_STATUS_RESOLVED_RELEASE', 'Resolved — release'],
  ['DISPUTE_STATUS_CLOSED', 'Closed'],
];

export function DisputesPage() {
  const { get, getNum, set } = useUrlState();
  const status = get('status');
  const selected = get('selected');
  const page = getNum('page', 1);

  const { data, isLoading, isFetching, refetch } = useDisputes({ status, page, pageSize: PAGE_SIZE });
  const disputes = data?.disputes ?? [];
  const total = totalItems(data?.pagination, disputes.length);
  const lookup = React.useMemo(() => identityLookup(data?.users), [data?.users]);
  const selectedDispute = React.useMemo(
    () => disputes.find((d) => d.disputeId === selected),
    [disputes, selected],
  );

  const columns = React.useMemo<ColumnDef<AdminDispute>[]>(
    () => [
      {
        id: 'dispute',
        header: 'Dispute',
        enableSorting: false,
        cell: ({ row }) => {
          const d = row.original;
          return (
            <div className="min-w-0">
              <div className="truncate font-mono text-xs font-medium">{shortId(d.disputeId)}</div>
              <div className="truncate text-xs text-muted-foreground">{d.reason || '—'}</div>
            </div>
          );
        },
      },
      {
        id: 'payment',
        header: 'Payment',
        enableSorting: false,
        cell: ({ row }) => <span className="font-mono text-xs text-muted-foreground">{shortId(row.original.paymentId)}</span>,
      },
      {
        id: 'raisedBy',
        header: 'Raised by',
        enableSorting: false,
        cell: ({ row }) => {
          const u = lookup(row.original.raisedBy);
          return <IdentityCell username={u?.username} name={u?.displayName} avatarUrl={u?.avatarUrl} fallbackId={row.original.raisedBy} />;
        },
      },
      { id: 'status', header: 'Status', enableSorting: false, cell: ({ row }) => <DisputeStatusBadge status={row.original.status} /> },
      {
        id: 'created',
        header: 'Raised',
        accessorFn: (d) => Number(d.createdAt || 0),
        cell: ({ row }) => <span title={formatDay(row.original.createdAt)}>{formatRelative(row.original.createdAt)}</span>,
      },
    ],
    [lookup],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Disputes"
        description={`${formatNumber(total)} total`}
        actions={
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Select value={status || 'all'} onValueChange={(v) => set({ status: v === 'all' ? '' : v, page: 1 })}>
          <SelectTrigger className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map(([v, l]) => (
              <SelectItem key={v} value={v}>
                {l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={disputes}
        loading={isLoading}
        getRowId={(d) => d.disputeId}
        onRowClick={(d) => set({ selected: d.disputeId })}
        emptyState={<EmptyState icon={Gavel} title="No disputes found" description="Nothing in the queue for this filter." />}
      />
      <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={(p) => set({ page: p })} />

      <Sheet open={!!selected} onOpenChange={(o) => !o && set({ selected: '' })}>
        <SheetContent>{selectedDispute && <DisputeDetail dispute={selectedDispute} lookup={lookup} />}</SheetContent>
      </Sheet>
    </div>
  );
}
