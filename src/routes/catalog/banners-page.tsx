import * as React from 'react';
import { ImageOff, Images, Pencil, Plus, PowerOff, RefreshCw } from 'lucide-react';
import { useBannerActions, useHomeBanners, type BannerInput } from './queries';
import { BannerDialog } from './banner-dialog';
import { PreviewableImage } from './image-preview';
import type { AdminHomeBanner } from '@/lib/types';
import { useAuth } from '@/lib/auth';
import { formatNumber, toNum } from '@/lib/format';
import { PageHeader } from '@/components/data/page-header';
import { EmptyState } from '@/components/data/empty-state';
import { ConfirmDialog } from '@/components/data/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/sonner';

export function BannersPage() {
  const { can } = useAuth();
  const manage = can('catalog.manage');
  const { data, isLoading, isFetching, refetch } = useHomeBanners();
  const actions = useBannerActions();

  const banners = React.useMemo(
    () =>
      [...(data?.banners ?? [])].sort(
        (a, b) => (a.placement || '').localeCompare(b.placement || '') || toNum(a.sortOrder) - toNum(b.sortOrder),
      ),
    [data],
  );

  const [editing, setEditing] = React.useState<AdminHomeBanner | null | undefined>(undefined);
  const [deactivating, setDeactivating] = React.useState<AdminHomeBanner | null>(null);
  const dialogOpen = editing !== undefined;

  async function handleSubmit(input: BannerInput, reason: string) {
    await actions.upsert.mutateAsync({ banner: input, reason });
    toast.success(input.bannerId ? 'Banner updated' : 'Banner created');
  }

  async function handleDeactivate(reason: string) {
    if (!deactivating) return;
    await actions.deactivate.mutateAsync({ bannerId: deactivating.bannerId, reason });
    toast.success('Banner deactivated');
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Home banners"
        description={`${formatNumber(banners.length)} banner${banners.length === 1 ? '' : 's'}`}
        actions={
          <>
            <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={isFetching ? 'animate-spin' : ''} />
              Refresh
            </Button>
            {manage && (
              <Button onClick={() => setEditing(null)}>
                <Plus />
                New banner
              </Button>
            )}
          </>
        }
      />

      <div className="overflow-hidden rounded-xl border bg-card">
        {isLoading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : banners.length === 0 ? (
          <EmptyState
            icon={Images}
            title="No banners yet"
            description="Create the first home-screen banner to control the app's hero and promo slots."
            action={manage ? <Button onClick={() => setEditing(null)}><Plus /> New banner</Button> : undefined}
          />
        ) : (
          <ul className="divide-y">
            {banners.map((b) => (
              <li key={b.bannerId}>
                <BannerRow banner={b} manage={manage} onEdit={setEditing} onDeactivate={setDeactivating} />
              </li>
            ))}
          </ul>
        )}
      </div>

      {manage && (
        <BannerDialog
          open={dialogOpen}
          onOpenChange={(o) => !o && setEditing(undefined)}
          banner={editing ?? undefined}
          onSubmit={handleSubmit}
        />
      )}

      <ConfirmDialog
        open={deactivating !== null}
        onOpenChange={(o) => !o && setDeactivating(null)}
        title="Deactivate banner"
        description={deactivating ? `Deactivate this ${deactivating.placement} banner? It will stop showing in the app.` : ''}
        confirmLabel="Deactivate"
        destructive
        requireReason
        onConfirm={handleDeactivate}
      />
    </div>
  );
}

function BannerRow({
  banner,
  manage,
  onEdit,
  onDeactivate,
}: {
  banner: AdminHomeBanner;
  manage: boolean;
  onEdit: (b: AdminHomeBanner) => void;
  onDeactivate: (b: AdminHomeBanner) => void;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="h-12 w-16 shrink-0 overflow-hidden rounded border bg-muted">
        {banner.imageUrl ? (
          <PreviewableImage
            src={banner.imageUrl}
            className="h-full w-full object-cover"
            title={`${banner.placement} banner`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <ImageOff className="size-4" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Badge tone="muted">{banner.placement}</Badge>
          <span className="truncate font-medium">{banner.title || '—'}</span>
          {banner.active ? <Badge tone="success" dot>active</Badge> : <Badge tone="muted" dot>inactive</Badge>}
        </div>
        <div className="truncate text-xs text-muted-foreground">
          {banner.badge && <span className="mr-2">{banner.badge}</span>}
          {banner.ctaLabel && <span className="mr-2">CTA: {banner.ctaLabel}</span>}
          <span>sort {toNum(banner.sortOrder)}</span>
        </div>
      </div>
      {manage && (
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="icon-sm" onClick={() => onEdit(banner)} title="Edit">
            <Pencil />
            <span className="sr-only">Edit</span>
          </Button>
          {banner.active && (
            <Button variant="ghost" size="icon-sm" onClick={() => onDeactivate(banner)} title="Deactivate">
              <PowerOff />
              <span className="sr-only">Deactivate</span>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
