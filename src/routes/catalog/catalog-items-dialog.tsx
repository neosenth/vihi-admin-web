import * as React from 'react';
import { Pencil, Plus, PowerOff } from 'lucide-react';
import { useCatalogItemActions, useCatalogItems } from './queries';
import { ImageUpload } from './image-upload';
import { PreviewableImage } from './image-preview';
import { toNum } from '@/lib/format';
import type { AdminServiceCategory, CatalogItem } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/data/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/sonner';

function rupees(minor: number): string {
  return `₹${(minor / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

/**
 * Manages the standardized catalog items (package-types + combos) under one
 * subcategory. Opened from the catalog page's subcategory rows.
 */
export function CatalogItemsDialog({
  open,
  onOpenChange,
  subcategory,
  allSubcategories,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subcategory: AdminServiceCategory | null;
  /** All subcategories — for combo member selection. */
  allSubcategories: AdminServiceCategory[];
}) {
  const subId = subcategory?.categoryId;
  const { data, isLoading } = useCatalogItems(open ? subId : undefined);
  const actions = useCatalogItemActions(subId);
  const [editing, setEditing] = React.useState<CatalogItem | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [deactivating, setDeactivating] = React.useState<CatalogItem | null>(null);

  const items = data?.items ?? [];
  const subName = (id: string) => allSubcategories.find((c) => c.categoryId === id)?.name ?? id;

  async function handleDeactivate(reason: string) {
    if (!deactivating?.id) return;
    await actions.deactivate.mutateAsync({ id: deactivating.id, reason });
    toast.success('Catalog item deactivated');
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Catalog · {subcategory?.name}</DialogTitle>
            <DialogDescription>
              Standardized package-types &amp; combos providers can offer under this subcategory.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            {isLoading ? (
              <>
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </>
            ) : items.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">No catalog items yet.</p>
            ) : (
              items.map((it) => (
                <div key={it.id} className="flex items-start gap-3 rounded-lg border bg-card p-3">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md border bg-muted">
                    {it.imageUrl && (
                      <PreviewableImage src={it.imageUrl} className="h-full w-full object-cover" title={it.name} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{it.name}</span>
                      <Badge tone={it.kind === 'combo' ? 'info' : 'muted'}>{it.kind === 'combo' ? 'combo' : 'service'}</Badge>
                      {!it.active && <Badge tone="muted" dot>inactive</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {rupees(toNum(it.suggestedPriceMinor))}
                      {(toNum(it.minPriceMinor) > 0 || toNum(it.maxPriceMinor) > 0) && (
                        <> · caps {rupees(toNum(it.minPriceMinor))}–{toNum(it.maxPriceMinor) > 0 ? rupees(toNum(it.maxPriceMinor)) : '∞'}</>
                      )}
                      {toNum(it.defaultDurationMinutes) > 0 && <> · {toNum(it.defaultDurationMinutes)} min</>}
                    </p>
                    {it.kind === 'combo' && (it.members?.length ?? 0) > 0 && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Bundles: {it.members!.map((m) => subName(m.memberSubcategoryId)).join(', ')}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={() => setEditing(it)} title="Edit">
                      <Pencil />
                    </Button>
                    {it.active && (
                      <Button variant="ghost" size="icon-sm" onClick={() => setDeactivating(it)} title="Deactivate">
                        <PowerOff />
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <DialogFooter>
            <Button onClick={() => setCreating(true)}>
              <Plus /> New item
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {subId && (
        <CatalogItemForm
          open={creating || editing !== null}
          onOpenChange={(o) => {
            if (!o) {
              setCreating(false);
              setEditing(null);
            }
          }}
          subcategoryId={subId}
          item={editing ?? undefined}
          allSubcategories={allSubcategories.filter((c) => c.categoryId !== subId)}
          onSubmit={async (item, reason) => {
            await actions.upsert.mutateAsync({ item, reason });
            toast.success(editing ? 'Catalog item updated' : 'Catalog item created');
          }}
        />
      )}

      <ConfirmDialog
        open={deactivating !== null}
        onOpenChange={(o) => !o && setDeactivating(null)}
        title="Deactivate catalog item"
        description={`Deactivate “${deactivating?.name ?? 'this item'}”? It will be hidden but not deleted.`}
        confirmLabel="Deactivate"
        destructive
        requireReason
        onConfirm={handleDeactivate}
      />
    </>
  );
}

function CatalogItemForm({
  open,
  onOpenChange,
  subcategoryId,
  item,
  allSubcategories,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subcategoryId: string;
  item?: CatalogItem;
  allSubcategories: AdminServiceCategory[];
  onSubmit: (item: CatalogItem, reason: string) => Promise<void>;
}) {
  const editing = !!item;
  const [kind, setKind] = React.useState('service');
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [duration, setDuration] = React.useState('60');
  const [suggested, setSuggested] = React.useState('');
  const [minPrice, setMinPrice] = React.useState('');
  const [maxPrice, setMaxPrice] = React.useState('');
  const [compareAt, setCompareAt] = React.useState('');
  const [perks, setPerks] = React.useState('');
  const [sortOrder, setSortOrder] = React.useState('0');
  const [active, setActive] = React.useState(true);
  const [imageUrl, setImageUrl] = React.useState('');
  const [members, setMembers] = React.useState<string[]>([]);
  const [reason, setReason] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (!open) return;
    setKind(item?.kind || 'service');
    setName(item?.name ?? '');
    setDescription(item?.description ?? '');
    setDuration(String(item?.defaultDurationMinutes || 60));
    setSuggested(item?.suggestedPriceMinor ? String(toNum(item.suggestedPriceMinor) / 100) : '');
    setMinPrice(item?.minPriceMinor ? String(toNum(item.minPriceMinor) / 100) : '');
    setMaxPrice(item?.maxPriceMinor ? String(toNum(item.maxPriceMinor) / 100) : '');
    setCompareAt(item?.compareAtMinor ? String(toNum(item.compareAtMinor) / 100) : '');
    setPerks((item?.perks ?? []).join('\n'));
    setSortOrder(String(toNum(item?.sortOrder)));
    setActive(item?.active ?? true);
    // Empty unless newly uploaded; for an existing item keep its url so save preserves it.
    setImageUrl(item?.imageUrl ?? '');
    setMembers((item?.members ?? []).map((m) => m.memberSubcategoryId));
    setReason('');
    setError('');
    setSubmitting(false);
  }, [open, item]);

  function toMinor(major: string): number {
    const n = Math.round(Number(major) * 100);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function toggleMember(id: string) {
    setMembers((cur) => (cur.includes(id) ? cur.filter((m) => m !== id) : [...cur, id]));
  }

  async function handleSubmit() {
    if (!name.trim()) {
      setError('Name is required.');
      return;
    }
    const min = toMinor(minPrice);
    const max = toMinor(maxPrice);
    if (max > 0 && min > max) {
      setError('Min price cannot exceed max price.');
      return;
    }
    if (kind === 'combo' && members.length === 0) {
      setError('A combo needs at least one bundled subcategory.');
      return;
    }
    if (!reason.trim()) {
      setError('A reason is required.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(
        {
          id: item?.id,
          subcategoryId,
          kind,
          name: name.trim(),
          description: description.trim(),
          defaultDurationMinutes: Number(duration) || 0,
          suggestedPriceMinor: toMinor(suggested),
          minPriceMinor: min,
          maxPriceMinor: max,
          compareAtMinor: toMinor(compareAt),
          perks: perks.split('\n').map((s) => s.trim()).filter(Boolean),
          imageUrl: imageUrl || undefined,
          sortOrder: Number(sortOrder) || 0,
          active,
          members:
            kind === 'combo'
              ? members.map((id, i) => ({ memberSubcategoryId: id, sortOrder: i }))
              : [],
        },
        reason.trim(),
      );
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save catalog item.');
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !submitting && onOpenChange(v)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit catalog item' : 'New catalog item'}</DialogTitle>
          <DialogDescription>A standardized offering providers attach to and price within caps.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ci-kind">Kind</Label>
              <Select value={kind} onValueChange={setKind}>
                <SelectTrigger id="ci-kind">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="service">Service (package-type)</SelectItem>
                  <SelectItem value="combo">Combo (bundle)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ci-sort">Sort order</Label>
              <Input id="ci-sort" type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ci-name">Name</Label>
            <Input id="ci-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Premium Hair Spa" autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ci-desc">Description</Label>
            <Textarea id="ci-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ci-suggested">Suggested price (₹)</Label>
              <Input id="ci-suggested" type="number" value={suggested} onChange={(e) => setSuggested(e.target.value)} placeholder="0" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ci-duration">Duration (min)</Label>
              <Input id="ci-duration" type="number" value={duration} onChange={(e) => setDuration(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ci-min">Min price (₹)</Label>
              <Input id="ci-min" type="number" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="0 = none" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ci-max">Max price (₹)</Label>
              <Input id="ci-max" type="number" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="0 = none" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ci-compare">Compare-at (₹)</Label>
              <Input id="ci-compare" type="number" value={compareAt} onChange={(e) => setCompareAt(e.target.value)} placeholder="0 = none" />
            </div>
          </div>
          {kind === 'combo' && (
            <div className="space-y-1.5">
              <Label>Bundled subcategories</Label>
              <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border p-2">
                {allSubcategories.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No other subcategories available.</p>
                ) : (
                  allSubcategories.map((c) => (
                    <label key={c.categoryId} className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={members.includes(c.categoryId)}
                        onChange={() => toggleMember(c.categoryId)}
                      />
                      {c.name}
                    </label>
                  ))
                )}
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="ci-perks">Perks (one per line)</Label>
            <Textarea id="ci-perks" value={perks} onChange={(e) => setPerks(e.target.value)} rows={2} />
          </div>
          <ImageUpload purpose="category" label="Image (3:2)" initialPreview={imageUrl} onUploaded={setImageUrl} />
          <div className="space-y-1.5">
            <Label htmlFor="ci-active">Active</Label>
            <div className="flex h-9 items-center gap-2">
              <Switch id="ci-active" checked={active} onCheckedChange={setActive} />
              <span className="text-sm text-muted-foreground">{active ? 'Visible' : 'Hidden'}</span>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ci-reason">Reason</Label>
            <Input id="ci-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why are you making this change?" />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Saving…' : editing ? 'Save changes' : 'Create item'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
