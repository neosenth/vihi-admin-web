import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { FileVideo, RefreshCw, X } from 'lucide-react';
import { useContent } from './queries';
import { ContentDetail } from './content-detail';
import type { AdminContent } from '@/lib/types';
import { useUrlState } from '@/lib/use-url-state';
import { totalItems } from '@/lib/rpc';
import { cleanEnum, formatDay, formatNumber, formatRelative, shortId } from '@/lib/format';
import { PageHeader } from '@/components/data/page-header';
import { DataTable } from '@/components/data/data-table';
import { Pagination } from '@/components/data/pagination';
import { SearchInput } from '@/components/data/search-input';
import { EmptyState } from '@/components/data/empty-state';
import { IdentityCell, identityLookup } from '@/components/data/identity-cell';
import { ModerationBadge } from '@/components/status';
import { Thumbnail } from '@/components/media/thumbnail';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent } from '@/components/ui/sheet';

const PAGE_SIZE = 25;

export function ContentPage() {
  const { get, getNum, set } = useUrlState();
  const query = get('q');
  const contentType = get('type');
  const moderationState = get('moderation');
  const creator = get('creator');
  const selected = get('selected');
  const page = getNum('page', 1);

  const { data, isLoading, isFetching, refetch } = useContent({
    query,
    contentType,
    moderationState,
    creator,
    page,
    pageSize: PAGE_SIZE,
  });
  const items = data?.content ?? [];
  const total = totalItems(data?.pagination, items.length);
  const lookup = React.useMemo(() => identityLookup(data?.users), [data?.users]);

  const columns = React.useMemo<ColumnDef<AdminContent>[]>(
    () => [
      {
        id: 'content',
        header: 'Content',
        enableSorting: false,
        cell: ({ row }) => {
          const c = row.original;
          return (
            <div className="flex items-center gap-3">
              <Thumbnail src={c.thumbnailUrl} className="w-9 shrink-0" />
              <div className="min-w-0 max-w-[18rem]">
                <div className="truncate font-medium">{c.bodyText || shortId(c.contentId)}</div>
                <div className="truncate font-mono text-xs text-muted-foreground">{shortId(c.contentId)}</div>
              </div>
            </div>
          );
        },
      },
      {
        id: 'creator',
        header: 'Creator',
        enableSorting: false,
        cell: ({ row }) => {
          const u = lookup(row.original.creatorId);
          return <IdentityCell username={u?.username} name={u?.displayName} avatarUrl={u?.avatarUrl} fallbackId={row.original.creatorId} />;
        },
      },
      {
        id: 'type',
        header: 'Type',
        enableSorting: false,
        cell: ({ row }) => (
          <Badge tone={row.original.contentType?.includes('VIDEO') ? 'primary' : 'info'}>{cleanEnum(row.original.contentType)}</Badge>
        ),
      },
      {
        id: 'state',
        header: 'State',
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm">
            {cleanEnum(row.original.state)} <span className="text-muted-foreground">/ {cleanEnum(row.original.visibility)}</span>
          </span>
        ),
      },
      { id: 'moderation', header: 'Moderation', enableSorting: false, cell: ({ row }) => <ModerationBadge state={row.original.moderationState} /> },
      {
        id: 'created',
        header: 'Created',
        accessorFn: (c) => Number(c.createdAt || 0),
        cell: ({ row }) => <span title={formatDay(row.original.createdAt)}>{formatRelative(row.original.createdAt)}</span>,
      },
      {
        id: 'updated',
        header: 'Updated',
        accessorFn: (c) => Number(c.updatedAt || 0),
        cell: ({ row }) => <span title={formatDay(row.original.updatedAt)}>{formatRelative(row.original.updatedAt)}</span>,
      },
    ],
    [lookup],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Content"
        description={`${formatNumber(total)} items`}
        actions={
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={query} onChange={(v) => set({ q: v, page: 1 })} placeholder="Search content or ID" />
        <FilterSelect
          value={contentType || 'all'}
          onChange={(v) => set({ type: v === 'all' ? '' : v, page: 1 })}
          options={[
            ['all', 'All types'],
            ['video_post', 'Video post'],
            ['gig_post', 'Gig post'],
          ]}
        />
        <FilterSelect
          value={moderationState || 'all'}
          onChange={(v) => set({ moderation: v === 'all' ? '' : v, page: 1 })}
          options={[
            ['all', 'All moderation'],
            ['CONTENT_MODERATION_STATE_NONE', 'None'],
            ['CONTENT_MODERATION_STATE_UNDER_REVIEW', 'Under review'],
            ['CONTENT_MODERATION_STATE_HIDDEN', 'Hidden'],
            ['CONTENT_MODERATION_STATE_POLICY_TOMBSTONED', 'Tombstoned'],
            ['CONTENT_MODERATION_STATE_RESTORED', 'Restored'],
          ]}
        />
        {creator && (
          <Badge tone="primary" className="h-8 gap-1.5 px-2.5">
            Creator {shortId(creator, 6)}
            <button onClick={() => set({ creator: '', page: 1 })} aria-label="Clear creator filter">
              <X className="size-3" />
            </button>
          </Badge>
        )}
      </div>

      <DataTable
        columns={columns}
        data={items}
        loading={isLoading}
        getRowId={(c) => c.contentId}
        onRowClick={(c) => set({ selected: c.contentId })}
        emptyState={<EmptyState icon={FileVideo} title="No content found" description="Try adjusting your search or filters." />}
      />
      <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={(p) => set({ page: p })} />

      <Sheet open={!!selected} onOpenChange={(o) => !o && set({ selected: '' })}>
        <SheetContent>{selected && <ContentDetail contentId={selected} />}</SheetContent>
      </Sheet>
    </div>
  );
}

function FilterSelect({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-44">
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
