import * as React from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useProviderPackageActions, useProviderPackages } from './queries';
import { useAuth } from '@/lib/auth';
import { toNum } from '@/lib/format';
import type { AdminServiceCategory, ServicePackage } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DetailSection } from '@/components/data/detail';
import { ConfirmDialog } from '@/components/data/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/sonner';

/** Format minor units (paise) as a rupee price. */
function formatPrice(minor: number, currency = 'INR'): string {
  const major = minor / 100;
  const symbol = currency === 'INR' ? '₹' : `${currency} `;
  return `${symbol}${major.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

/**
 * A provider's service catalogue — the priced packages they offer. Admins can
 * add/edit/deactivate any of them on the provider's behalf (providers also
 * self-manage these in the app). Repoints the old global "Manage catalog" link.
 */
export function ProviderCatalogue({
  userId,
  categories,
  categoryName,
}: {
  userId: string;
  categories: AdminServiceCategory[];
  categoryName: (id: string) => string;
}) {
  const { can } = useAuth();
  const { data, isLoading } = useProviderPackages(userId);
  const actions = useProviderPackageActions(userId);
  const canEdit = can('providers.moderate');
  const [editing, setEditing] = React.useState<ServicePackage | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [removing, setRemoving] = React.useState<ServicePackage | null>(null);

  const packages = data?.packages ?? [];
  // Subcategories are the categories that have a parent (the bookable leaves).
  const subcategories = React.useMemo(
    () => categories.filter((c) => c.parentId && c.active !== false),
    [categories],
  );

  async function handleRemove(reason: string) {
    if (!removing?.id) return;
    await actions.remove.mutateAsync({ packageId: removing.id, reason });
    toast.success('Package removed');
  }

  return (
    <DetailSection
      title="Catalogue"
      actions={
        canEdit ? (
          <Button variant="outline" size="sm" onClick={() => setCreating(true)}>
            <Plus /> Add package
          </Button>
        ) : undefined
      }
    >
      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : packages.length === 0 ? (
        <p className="text-sm text-muted-foreground">No packages yet.</p>
      ) : (
        <div className="space-y-2">
          {packages.map((p) => (
            <div
              key={p.id}
              className="flex items-start justify-between gap-3 rounded-lg border bg-card p-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{p.title?.trim() || 'Untitled'}</span>
                  {!p.active && <Badge tone="muted">Inactive</Badge>}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {categoryName(p.subcategoryId || '')} · {formatPrice(toNum(p.priceMinor), p.currency)} ·{' '}
                  {p.durationMinutes ?? 0} min
                </p>
                {p.description?.trim() && (
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{p.description}</p>
                )}
              </div>
              {canEdit && (
                <div className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="icon" onClick={() => setEditing(p)} aria-label="Edit package">
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setRemoving(p)} aria-label="Remove package">
                    <Trash2 />
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <PackageDialog
        open={creating || editing !== null}
        onOpenChange={(o) => {
          if (!o) {
            setCreating(false);
            setEditing(null);
          }
        }}
        pkg={editing ?? undefined}
        subcategories={subcategories}
        onSubmit={async (servicePackage, reason) => {
          await actions.upsert.mutateAsync({ servicePackage, reason });
          toast.success(editing ? 'Package updated' : 'Package added');
        }}
      />

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Remove package"
        description={`Remove "${removing?.title?.trim() || 'this package'}" from the provider's catalogue? This cannot be undone.`}
        confirmLabel="Remove"
        destructive
        requireReason
        onConfirm={handleRemove}
      />
    </DetailSection>
  );
}

function PackageDialog({
  open,
  onOpenChange,
  pkg,
  subcategories,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pkg?: ServicePackage;
  subcategories: AdminServiceCategory[];
  onSubmit: (servicePackage: ServicePackage, reason: string) => Promise<void>;
}) {
  const editing = !!pkg;
  const [subcategoryId, setSubcategoryId] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [priceMajor, setPriceMajor] = React.useState('');
  const [durationMinutes, setDurationMinutes] = React.useState('60');
  const [perks, setPerks] = React.useState('');
  const [active, setActive] = React.useState(true);
  const [reason, setReason] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  // Resolve the parent category id for a chosen subcategory (server stores both).
  const parentOf = React.useCallback(
    (subId: string) => subcategories.find((c) => c.categoryId === subId)?.parentId ?? '',
    [subcategories],
  );

  React.useEffect(() => {
    if (!open) return;
    setSubcategoryId(pkg?.subcategoryId ?? '');
    setTitle(pkg?.title ?? '');
    setDescription(pkg?.description ?? '');
    setPriceMajor(pkg?.priceMinor ? String(toNum(pkg.priceMinor) / 100) : '');
    setDurationMinutes(String(pkg?.durationMinutes || 60));
    setPerks((pkg?.perks ?? []).join('\n'));
    setActive(pkg?.active ?? true);
    setReason('');
    setError('');
    setSubmitting(false);
  }, [open, pkg]);

  async function handleSubmit() {
    if (!title.trim()) {
      setError('Title is required.');
      return;
    }
    if (!subcategoryId) {
      setError('Pick a subcategory.');
      return;
    }
    const price = Math.round(Number(priceMajor) * 100);
    if (!Number.isFinite(price) || price < 0) {
      setError('Enter a valid price.');
      return;
    }
    const duration = Number(durationMinutes);
    if (!Number.isFinite(duration) || duration <= 0) {
      setError('Enter a valid duration.');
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
          id: pkg?.id,
          subcategoryId,
          categoryId: parentOf(subcategoryId),
          title: title.trim(),
          description: description.trim(),
          priceMinor: price,
          currency: pkg?.currency || 'INR',
          durationMinutes: duration,
          perks: perks
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          active,
        },
        reason.trim(),
      );
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save package.');
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !submitting && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit package' : 'New package'}</DialogTitle>
          <DialogDescription>
            {editing
              ? 'Update this package on the provider’s behalf.'
              : 'Add a priced package to the provider’s catalogue.'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="pkg-sub">Subcategory</Label>
            <Select value={subcategoryId} onValueChange={setSubcategoryId}>
              <SelectTrigger id="pkg-sub">
                <SelectValue placeholder="Select a subcategory" />
              </SelectTrigger>
              <SelectContent>
                {subcategories.map((c) => (
                  <SelectItem key={c.categoryId} value={c.categoryId}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pkg-title">Title</Label>
            <Input
              id="pkg-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Premium Hair Spa"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pkg-desc">Description</Label>
            <Textarea
              id="pkg-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What's included"
              rows={2}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pkg-price">Price (₹)</Label>
              <Input
                id="pkg-price"
                type="number"
                value={priceMajor}
                onChange={(e) => setPriceMajor(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pkg-duration">Duration (min)</Label>
              <Input
                id="pkg-duration"
                type="number"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                placeholder="60"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pkg-perks">Perks (one per line)</Label>
            <Textarea
              id="pkg-perks"
              value={perks}
              onChange={(e) => setPerks(e.target.value)}
              placeholder={'Head massage\nHair wash'}
              rows={2}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pkg-active">Active</Label>
            <div className="flex h-9 items-center gap-2">
              <Switch id="pkg-active" checked={active} onCheckedChange={setActive} />
              <span className="text-sm text-muted-foreground">{active ? 'Visible' : 'Hidden'}</span>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pkg-reason">Reason</Label>
            <Input
              id="pkg-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why are you making this change?"
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Saving…' : editing ? 'Save changes' : 'Add package'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
