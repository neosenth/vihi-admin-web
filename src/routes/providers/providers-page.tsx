import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { BadgeCheck, RefreshCw, Star } from 'lucide-react';
import { useProviders } from './queries';
import { ProviderDetail } from './provider-detail';
import { useServiceCategories } from '@/routes/catalog/queries';
import type { AdminProviderSummary } from '@/lib/types';
import { useUrlState } from '@/lib/use-url-state';
import { totalItems } from '@/lib/rpc';
import { formatNumber, toNum } from '@/lib/format';
import { PageHeader } from '@/components/data/page-header';
import { DataTable } from '@/components/data/data-table';
import { Pagination } from '@/components/data/pagination';
import { SearchInput } from '@/components/data/search-input';
import { EmptyState } from '@/components/data/empty-state';
import { IdentityCell } from '@/components/data/identity-cell';
import { PayoutAccountBadge, ProviderStatusBadge } from '@/components/status';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent } from '@/components/ui/sheet';

const PAGE_SIZE = 25;

// Filter values match the user-service lifecycle states 1:1 (see
// staffStatusFilterToDB). The console defaults to the actionable "pending"
// review queue; pick "All" to see live/onboarding/suspended too.
const STATUS_OPTIONS: [string, string][] = [
  ['all', 'All statuses'],
  ['pending', 'Pending review'],
  ['live', 'Live'],
  ['onboarding', 'Onboarding'],
  ['rejected', 'Rejected'],
  ['blocked', 'Blocked'],
  ['suspended', 'Suspended'],
];

export function ProvidersPage() {
  const { get, getNum, set } = useUrlState();
  const query = get('q');
  // Default landing = all providers (most discoverable); the Pending-review
  // filter is one click away for the moderation queue.
  const status = get('status') || 'all';
  const selected = get('selected');
  const page = getNum('page', 1);

  const { data, isLoading, isFetching, refetch } = useProviders({
    query,
    status: status === 'all' ? '' : status,
    page,
    pageSize: PAGE_SIZE,
  });
  const providers = data?.providers ?? [];
  const total = totalItems(data?.pagination, providers.length);

  // Resolve category IDs to names for display (shared with the Catalog route's cache).
  const { data: catData } = useServiceCategories();
  const categoryName = React.useMemo(() => {
    const map = new Map((catData?.categories ?? []).map((c) => [c.categoryId, c.name]));
    return (id: string) => map.get(id) ?? id;
  }, [catData]);

  const selectedProvider = React.useMemo(
    () => providers.find((p) => p.userId === selected),
    [providers, selected],
  );

  const columns = React.useMemo<ColumnDef<AdminProviderSummary>[]>(
    () => [
      {
        id: 'provider',
        header: 'Provider',
        enableSorting: false,
        cell: ({ row }) => {
          const p = row.original;
          return (
            <IdentityCell
              name={p.displayName}
              avatarUrl={p.avatarUrl}
              fallbackId={p.userId}
              secondaryFallback={p.headline}
              username={p.displayName}
            />
          );
        },
      },
      { id: 'status', header: 'Status', enableSorting: false, cell: ({ row }) => <ProviderStatusBadge status={row.original.providerStatus} /> },
      {
        id: 'payout',
        header: 'Payout',
        enableSorting: false,
        cell: ({ row }) => <PayoutAccountBadge status={row.original.payoutAccountStatus} />,
      },
      {
        id: 'rating',
        header: 'Rating',
        accessorFn: (p) => toNum(p.avgRating),
        cell: ({ row }) =>
          toNum(row.original.avgRating) > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Star className="size-3.5 text-warning" />
              {toNum(row.original.avgRating).toFixed(2)}
              {toNum(row.original.totalReviews) > 0 && (
                <span className="text-muted-foreground">({formatNumber(row.original.totalReviews)})</span>
              )}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: 'bookings',
        header: 'Bookings',
        accessorFn: (p) => toNum(p.completedBookingsCount),
        cell: ({ row }) => formatNumber(row.original.completedBookingsCount),
      },
      {
        id: 'categories',
        header: 'Categories',
        enableSorting: false,
        cell: ({ row }) => {
          const ids = row.original.categoryIds ?? [];
          if (ids.length === 0) return <span className="text-muted-foreground">—</span>;
          return (
            <div className="flex flex-wrap gap-1">
              {ids.slice(0, 2).map((id) => (
                <Badge key={id} tone="muted">{categoryName(id)}</Badge>
              ))}
              {ids.length > 2 && <Badge tone="muted">+{ids.length - 2}</Badge>}
            </div>
          );
        },
      },
    ],
    [categoryName],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Providers"
        description={`${formatNumber(total)} total`}
        actions={
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={query} onChange={(v) => set({ q: v, page: 1 })} placeholder="Search name, headline, ID" />
        <Select value={status} onValueChange={(v) => set({ status: v, page: 1 })}>
          <SelectTrigger className="w-48">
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
        data={providers}
        loading={isLoading}
        getRowId={(p) => p.userId}
        onRowClick={(p) => set({ selected: p.userId })}
        emptyState={<EmptyState icon={BadgeCheck} title="No providers found" description="Try adjusting your search or filters." />}
      />
      <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={(p) => set({ page: p })} />

      <Sheet open={!!selected} onOpenChange={(o) => !o && set({ selected: '' })}>
        <SheetContent>
          {selected && (
            <ProviderDetail
              userId={selected}
              fallback={selectedProvider}
              categoryName={categoryName}
              categories={catData?.categories ?? []}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
