import * as React from 'react';
import { ImageOff, MapPin, Pencil, Plus, PowerOff, RefreshCw } from 'lucide-react';
import { useServedAreaActions, useServedAreas, type ServedAreaInput } from './queries';
import { CityDialog } from './city-dialog';
import { PreviewableImage } from './image-preview';
import type { AdminServedArea } from '@/lib/types';
import { useAuth } from '@/lib/auth';
import { formatNumber, toNum } from '@/lib/format';
import { PageHeader } from '@/components/data/page-header';
import { EmptyState } from '@/components/data/empty-state';
import { ConfirmDialog } from '@/components/data/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/sonner';

export function CitiesPage() {
  const { can } = useAuth();
  const manage = can('catalog.manage');
  const { data, isLoading, isFetching, refetch } = useServedAreas();
  const actions = useServedAreaActions();

  const areas = React.useMemo(
    () =>
      [...(data?.areas ?? [])].sort(
        (a, b) => toNum(a.sortOrder) - toNum(b.sortOrder) || (a.city || '').localeCompare(b.city || ''),
      ),
    [data],
  );

  const [editing, setEditing] = React.useState<AdminServedArea | null | undefined>(undefined);
  const [deactivating, setDeactivating] = React.useState<AdminServedArea | null>(null);
  const dialogOpen = editing !== undefined;

  async function handleSubmit(input: ServedAreaInput, reason: string) {
    await actions.upsert.mutateAsync({ area: input, reason });
    toast.success(input.id ? 'City updated' : 'City created');
  }

  async function handleDeactivate(reason: string) {
    if (!deactivating) return;
    await actions.deactivate.mutateAsync({ id: deactivating.id, reason });
    toast.success('City deactivated');
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Cities"
        description={`${formatNumber(areas.length)} serviceable cit${areas.length === 1 ? 'y' : 'ies'}`}
        actions={
          <>
            <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={isFetching ? 'animate-spin' : ''} />
              Refresh
            </Button>
            {manage && (
              <Button onClick={() => setEditing(null)}>
                <Plus />
                New city
              </Button>
            )}
          </>
        }
      />

      <div className="overflow-hidden rounded-xl border bg-card">
        {isLoading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : areas.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title="No cities yet"
            description="Add the first serviceable city to populate the app's first-launch location picker."
            action={manage ? <Button onClick={() => setEditing(null)}><Plus /> New city</Button> : undefined}
          />
        ) : (
          <ul className="divide-y">
            {areas.map((a) => (
              <li key={a.id}>
                <CityRow area={a} manage={manage} onEdit={setEditing} onDeactivate={setDeactivating} />
              </li>
            ))}
          </ul>
        )}
      </div>

      {manage && (
        <CityDialog
          open={dialogOpen}
          onOpenChange={(o) => !o && setEditing(undefined)}
          area={editing ?? undefined}
          onSubmit={handleSubmit}
        />
      )}

      <ConfirmDialog
        open={deactivating !== null}
        onOpenChange={(o) => !o && setDeactivating(null)}
        title="Deactivate city"
        description={deactivating ? `Deactivate ${deactivating.displayName || deactivating.city}? It will stop showing as a serviceable city in the app.` : ''}
        confirmLabel="Deactivate"
        destructive
        requireReason
        onConfirm={handleDeactivate}
      />
    </div>
  );
}

function CityRow({
  area,
  manage,
  onEdit,
  onDeactivate,
}: {
  area: AdminServedArea;
  manage: boolean;
  onEdit: (a: AdminServedArea) => void;
  onDeactivate: (a: AdminServedArea) => void;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="h-12 w-16 shrink-0 overflow-hidden rounded border bg-muted">
        {area.imageUrl ? (
          <PreviewableImage
            src={area.imageUrl}
            className="h-full w-full object-cover"
            title={area.displayName || area.city}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <ImageOff className="size-4" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium">{area.displayName || area.city}</span>
          {area.active ? <Badge tone="success" dot>active</Badge> : <Badge tone="muted" dot>inactive</Badge>}
        </div>
        <div className="truncate text-xs text-muted-foreground">
          {area.tagline && <span className="mr-2">{area.tagline}</span>}
          <span className="mr-2">{toNum(area.radiusKm)} km radius</span>
          <span>sort {toNum(area.sortOrder)}</span>
        </div>
      </div>
      {manage && (
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="icon-sm" onClick={() => onEdit(area)} title="Edit">
            <Pencil />
            <span className="sr-only">Edit</span>
          </Button>
          {area.active && (
            <Button variant="ghost" size="icon-sm" onClick={() => onDeactivate(area)} title="Deactivate">
              <PowerOff />
              <span className="sr-only">Deactivate</span>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
