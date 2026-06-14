import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { RefreshCw, Users as UsersIcon } from 'lucide-react';
import { useUsers } from './queries';
import { UserDetail } from './user-detail';
import type { InternalUser } from '@/lib/types';
import { useUrlState } from '@/lib/use-url-state';
import { totalItems } from '@/lib/rpc';
import { cleanEnum, formatDay, formatNumber, fullName, maskContact } from '@/lib/format';
import { PageHeader } from '@/components/data/page-header';
import { DataTable } from '@/components/data/data-table';
import { Pagination } from '@/components/data/pagination';
import { SearchInput } from '@/components/data/search-input';
import { EmptyState } from '@/components/data/empty-state';
import { IdentityCell } from '@/components/data/identity-cell';
import { UserStateBadge } from '@/components/status';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent } from '@/components/ui/sheet';

const PAGE_SIZE = 25;

export function UsersPage() {
  const { get, getNum, set } = useUrlState();
  const query = get('q');
  const role = get('role');
  const banned = get('banned');
  const selected = get('selected');
  const page = getNum('page', 1);

  const { data, isLoading, isFetching, refetch } = useUsers({ query, role, banned, page, pageSize: PAGE_SIZE });
  const users = data?.users ?? [];
  const total = totalItems(data?.pagination, users.length);

  const columns = React.useMemo<ColumnDef<InternalUser>[]>(
    () => [
      {
        id: 'user',
        header: 'User',
        enableSorting: false,
        cell: ({ row }) => {
          const u = row.original;
          return (
            <IdentityCell
              username={u.username}
              name={fullName(u.firstName, u.lastName)}
              avatarUrl={u.avatarUrl}
              fallbackId={u.id}
              secondaryFallback={maskContact(u.email || u.phone)}
            />
          );
        },
      },
      { id: 'role', header: 'Role', enableSorting: false, cell: ({ row }) => <Badge tone="muted">{cleanEnum(row.original.role)}</Badge> },
      { id: 'state', header: 'State', enableSorting: false, cell: ({ row }) => <UserStateBadge user={row.original} /> },
      {
        id: 'followers',
        header: 'Followers',
        accessorFn: (u) => Number(u.followerCount || 0),
        cell: ({ row }) => formatNumber(row.original.followerCount),
      },
      {
        id: 'created',
        header: 'Joined',
        accessorFn: (u) => Number(u.createdAt || 0),
        cell: ({ row }) => formatDay(row.original.createdAt),
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Users"
        description={`${formatNumber(total)} total`}
        actions={
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={query} onChange={(v) => set({ q: v, page: 1 })} placeholder="Search username, email, phone, ID" />
        <FilterSelect
          value={banned || 'all'}
          onChange={(v) => set({ banned: v === 'all' ? '' : v, page: 1 })}
          options={[
            ['all', 'All states'],
            ['true', 'Banned'],
            ['false', 'Active'],
          ]}
        />
        <FilterSelect
          value={role || 'all'}
          onChange={(v) => set({ role: v === 'all' ? '' : v, page: 1 })}
          options={[
            ['all', 'All roles'],
            ['USER_ROLE_USER', 'User'],
            ['USER_ROLE_ADMIN', 'Admin'],
            ['USER_ROLE_SUPER_ADMIN', 'Super admin'],
          ]}
        />
      </div>

      <DataTable
        columns={columns}
        data={users}
        loading={isLoading}
        getRowId={(u) => u.id}
        onRowClick={(u) => set({ selected: u.id })}
        emptyState={<EmptyState icon={UsersIcon} title="No users found" description="Try adjusting your search or filters." />}
      />
      <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={(p) => set({ page: p })} />

      <Sheet open={!!selected} onOpenChange={(o) => !o && set({ selected: '' })}>
        <SheetContent>{selected && <UserDetail userId={selected} />}</SheetContent>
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
