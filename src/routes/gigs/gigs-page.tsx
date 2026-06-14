import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { Briefcase, RefreshCw, X } from 'lucide-react';
import { useGigs } from './queries';
import { GigDetail } from './gig-detail';
import type { AdminGig } from '@/lib/types';
import { useUrlState } from '@/lib/use-url-state';
import { totalItems } from '@/lib/rpc';
import { formatDay, formatMoney, formatNumber, formatRelative, shortId } from '@/lib/format';
import { PageHeader } from '@/components/data/page-header';
import { DataTable } from '@/components/data/data-table';
import { Pagination } from '@/components/data/pagination';
import { SearchInput } from '@/components/data/search-input';
import { EmptyState } from '@/components/data/empty-state';
import { IdentityCell, identityLookup } from '@/components/data/identity-cell';
import { Thumbnail } from '@/components/media/thumbnail';
import { GigStatusBadge } from '@/components/status';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent } from '@/components/ui/sheet';

const PAGE_SIZE = 25;

export function GigsPage() {
  const { get, getNum, set } = useUrlState();
  const query = get('q');
  const status = get('status');
  const user = get('user');
  const selected = get('selected');
  const page = getNum('page', 1);

  const { data, isLoading, isFetching, refetch } = useGigs({ query, status, user, page, pageSize: PAGE_SIZE });
  const gigs = data?.gigs ?? [];
  const total = totalItems(data?.pagination, gigs.length);
  const lookup = React.useMemo(() => identityLookup(data?.users), [data?.users]);

  const columns = React.useMemo<ColumnDef<AdminGig>[]>(
    () => [
      {
        id: 'gig',
        header: 'Gig',
        enableSorting: false,
        cell: ({ row }) => {
          const g = row.original;
          return (
            <div className="flex items-center gap-3">
              <Thumbnail src={g.thumbnailUrl} className="h-10 w-16 shrink-0" />
              <div className="min-w-0">
                <div className="truncate font-medium">{g.title || shortId(g.gigId)}</div>
                <div className="truncate font-mono text-xs text-muted-foreground">{shortId(g.gigId)}</div>
              </div>
            </div>
          );
        },
      },
      {
        id: 'client',
        header: 'Client',
        enableSorting: false,
        cell: ({ row }) => {
          const u = lookup(row.original.clientId);
          return <IdentityCell username={u?.username} name={u?.displayName} avatarUrl={u?.avatarUrl} fallbackId={row.original.clientId} />;
        },
      },
      { id: 'status', header: 'Status', enableSorting: false, cell: ({ row }) => <GigStatusBadge status={row.original.status} /> },
      {
        id: 'budget',
        header: 'Budget',
        accessorFn: (g) => Number(g.acceptedPrice || g.estimatedPrice || 0),
        cell: ({ row }) => formatMoney(row.original.acceptedPrice || row.original.estimatedPrice, row.original.currency),
      },
      {
        id: 'updated',
        header: 'Updated',
        accessorFn: (g) => Number(g.updatedAt || 0),
        cell: ({ row }) => <span title={formatDay(row.original.updatedAt)}>{formatRelative(row.original.updatedAt)}</span>,
      },
    ],
    [lookup],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Gigs"
        description={`${formatNumber(total)} total`}
        actions={
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={query} onChange={(v) => set({ q: v, page: 1 })} placeholder="Search title, gig ID" />
        <FilterSelect
          value={status || 'all'}
          onChange={(v) => set({ status: v === 'all' ? '' : v, page: 1 })}
          options={[
            ['all', 'All statuses'],
            ['GIG_STATUS_OPEN', 'Open'],
            ['GIG_STATUS_HIRED', 'Hired'],
            ['GIG_STATUS_COMPLETED', 'Completed'],
            ['GIG_STATUS_CANCELLED', 'Cancelled'],
            ['GIG_STATUS_EXPIRED', 'Expired'],
          ]}
        />
        {user && (
          <Badge tone="muted" className="gap-1.5 py-1 pl-2.5 pr-1.5 normal-case">
            Filtered by user: {shortId(user)}
            <button
              type="button"
              onClick={() => set({ user: '', page: 1 })}
              className="rounded-full p-0.5 hover:bg-foreground/10"
              aria-label="Clear user filter"
            >
              <X className="size-3" />
            </button>
          </Badge>
        )}
      </div>

      <DataTable
        columns={columns}
        data={gigs}
        loading={isLoading}
        getRowId={(g) => g.gigId}
        onRowClick={(g) => set({ selected: g.gigId })}
        emptyState={<EmptyState icon={Briefcase} title="No gigs found" description="Try adjusting your search or filters." />}
      />
      <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={(p) => set({ page: p })} />

      <Sheet open={!!selected} onOpenChange={(o) => !o && set({ selected: '' })}>
        <SheetContent>{selected && <GigDetail gigId={selected} />}</SheetContent>
      </Sheet>
    </div>
  );
}

function FilterSelect({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-40">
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
