import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { CreditCard, RefreshCw, ShieldAlert } from 'lucide-react';
import { usePayments, useCancelInFlightBookings } from './queries';
import { PaymentDetail } from './payment-detail';
import { useAuth } from '@/lib/auth';
import type { AdminPayment } from '@/lib/types';
import { useUrlState } from '@/lib/use-url-state';
import { totalItems } from '@/lib/rpc';
import { formatDay, formatMoney, formatNumber, formatRelative, shortId } from '@/lib/format';
import { PageHeader } from '@/components/data/page-header';
import { DataTable } from '@/components/data/data-table';
import { Pagination } from '@/components/data/pagination';
import { SearchInput } from '@/components/data/search-input';
import { EmptyState } from '@/components/data/empty-state';
import { IdentityCell, identityLookup } from '@/components/data/identity-cell';
import { PaymentStatusBadge } from '@/components/status';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/data/confirm-dialog';
import { toast } from '@/components/ui/sonner';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent } from '@/components/ui/sheet';

const PAGE_SIZE = 25;

const STATUS_OPTIONS: [string, string][] = [
  ['all', 'All statuses'],
  ['INTERNAL_PAYMENT_STATUS_CREATED', 'Created'],
  ['INTERNAL_PAYMENT_STATUS_AUTHORIZED', 'Authorized'],
  ['INTERNAL_PAYMENT_STATUS_HELD', 'Held'],
  ['INTERNAL_PAYMENT_STATUS_RELEASED', 'Released'],
  ['INTERNAL_PAYMENT_STATUS_PAID_OUT', 'Paid out'],
  ['INTERNAL_PAYMENT_STATUS_REFUNDED', 'Refunded'],
  ['INTERNAL_PAYMENT_STATUS_FAILED', 'Failed'],
];

export function PaymentsPage() {
  const { get, getNum, set } = useUrlState();
  const { can } = useAuth();
  const query = get('q');
  const status = get('status');
  const selected = get('selected');
  const page = getNum('page', 1);

  const { data, isLoading, isFetching, refetch } = usePayments({ query, status, page, pageSize: PAGE_SIZE });
  const payments = data?.payments ?? [];
  const total = totalItems(data?.pagination, payments.length);
  const lookup = React.useMemo(() => identityLookup(data?.users), [data?.users]);

  const columns = React.useMemo<ColumnDef<AdminPayment>[]>(
    () => [
      {
        id: 'payment',
        header: 'Payment',
        enableSorting: false,
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="min-w-0">
              <div className="truncate font-medium tabular-nums">{formatMoney(p.amountMinor, p.currency)}</div>
              <div className="truncate font-mono text-xs text-muted-foreground">{shortId(p.paymentId)}</div>
            </div>
          );
        },
      },
      {
        id: 'booking',
        header: 'Booking',
        enableSorting: false,
        cell: ({ row }) => <span className="font-mono text-xs text-muted-foreground">{shortId(row.original.bookingId)}</span>,
      },
      {
        id: 'payer',
        header: 'Payer',
        enableSorting: false,
        cell: ({ row }) => {
          const u = lookup(row.original.payerId);
          return <IdentityCell username={u?.username} name={u?.displayName} avatarUrl={u?.avatarUrl} fallbackId={row.original.payerId} />;
        },
      },
      { id: 'status', header: 'Status', enableSorting: false, cell: ({ row }) => <PaymentStatusBadge status={row.original.status} /> },
      { id: 'provider', header: 'Provider', enableSorting: false, cell: ({ row }) => row.original.provider || '—' },
      {
        id: 'updated',
        header: 'Updated',
        accessorFn: (p) => Number(p.updatedAt || 0),
        cell: ({ row }) => <span title={formatDay(row.original.updatedAt)}>{formatRelative(row.original.updatedAt)}</span>,
      },
    ],
    [lookup],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payments"
        description={`${formatNumber(total)} total`}
        actions={
          <>
            {can('payments.cancelInflight') && <CancelInFlightControl />}
            <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={isFetching ? 'animate-spin' : ''} />
              Refresh
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={query} onChange={(v) => set({ q: v, page: 1 })} placeholder="Search payment ID, booking" />
        <Select value={status || 'all'} onValueChange={(v) => set({ status: v === 'all' ? '' : v, page: 1 })}>
          <SelectTrigger className="w-44">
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
        data={payments}
        loading={isLoading}
        getRowId={(p) => p.paymentId}
        onRowClick={(p) => set({ selected: p.paymentId })}
        emptyState={<EmptyState icon={CreditCard} title="No payments found" description="Try adjusting your search or filters." />}
      />
      <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={(p) => set({ page: p })} />

      <Sheet open={!!selected} onOpenChange={(o) => !o && set({ selected: '' })}>
        <SheetContent>{selected && <PaymentDetail paymentId={selected} />}</SheetContent>
      </Sheet>
    </div>
  );
}

/**
 * The cutover sweep: cancels every in-flight booking in one shot.
 * Owner/SuperAdmin only (gated by the caller). Destructive + double-confirmed
 * via a required reason.
 */
function CancelInFlightControl() {
  const [open, setOpen] = React.useState(false);
  const cancel = useCancelInFlightBookings();

  async function run(reason: string) {
    const res = await cancel.mutateAsync({ reason });
    const n = Number(res.cancelledCount ?? 0);
    toast.success(`Cancelled ${n} in-flight booking${n === 1 ? '' : 's'}`);
  }

  return (
    <>
      <Button variant="destructive" onClick={() => setOpen(true)}>
        <ShieldAlert /> Cancel in-flight bookings
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Cancel all in-flight bookings"
        description="This cancels every open and in-progress booking across the platform (cutover sweep). This cannot be undone."
        confirmLabel="Cancel all in-flight bookings"
        destructive
        requireReason
        onConfirm={run}
      />
    </>
  );
}
