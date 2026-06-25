import * as React from 'react';
import type { CategoryInput } from './queries';
import type { AdminServiceCategory } from '@/lib/types';
import { toNum } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ImageUpload } from './image-upload';

const NO_PARENT = '__none__';

/** Icon tokens the Flutter client knows how to render (iconForToken). */
const ICON_TOKENS = ['scissors', 'sparkle', 'droplet', 'brush'] as const;

/** Slugify a name as a convenience default (lowercase, dashes). */
function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function CategoryDialog({
  open,
  onOpenChange,
  category,
  parents,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When provided, the dialog edits this category; otherwise it creates a new one. */
  category?: AdminServiceCategory;
  /** Candidate parent categories (top-level + the category itself excluded by caller). */
  parents: AdminServiceCategory[];
  onSubmit: (input: CategoryInput, reason: string) => Promise<void>;
}) {
  const editing = !!category;
  const [name, setName] = React.useState('');
  const [slug, setSlug] = React.useState('');
  const [slugDirty, setSlugDirty] = React.useState(false);
  const [parentId, setParentId] = React.useState<string>(NO_PARENT);
  const [sortOrder, setSortOrder] = React.useState('0');
  const [active, setActive] = React.useState(true);
  const [icon, setIcon] = React.useState('');
  const [tagline, setTagline] = React.useState('');
  const [bookingStyle, setBookingStyle] = React.useState('INSTANT_SLOT');
  // Empty unless a new image was uploaded this session; empty preserves the
  // curated image on save (booking-service COALESCEs it).
  const [imageUrl, setImageUrl] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (!open) return;
    setName(category?.name ?? '');
    setSlug(category?.slug ?? '');
    setSlugDirty(!!category);
    setParentId(category?.parentId || NO_PARENT);
    setSortOrder(String(toNum(category?.sortOrder)));
    setActive(category?.active ?? true);
    setIcon(category?.icon ?? '');
    setTagline(category?.tagline ?? '');
    setBookingStyle(category?.bookingStyle || 'INSTANT_SLOT');
    setImageUrl('');
    setReason('');
    setError('');
    setSubmitting(false);
  }, [open, category]);

  function handleName(v: string) {
    setName(v);
    if (!slugDirty) setSlug(slugify(v));
  }

  async function handleSubmit() {
    if (!name.trim() || !slug.trim()) {
      setError('Name and slug are required.');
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
          categoryId: category?.categoryId,
          parentId: parentId === NO_PARENT ? undefined : parentId,
          slug: slug.trim(),
          name: name.trim(),
          sortOrder: Number(sortOrder) || 0,
          active,
          icon: icon || undefined,
          tagline: tagline.trim() || undefined,
          bookingStyle: bookingStyle || undefined,
          imageUrl: imageUrl || undefined,
        },
        reason.trim(),
      );
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save category.');
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !submitting && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit category' : 'New category'}</DialogTitle>
          <DialogDescription>
            {editing ? 'Update this service category. Changes apply across the catalog.' : 'Add a category to the service catalog.'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="cat-name">Name</Label>
            <Input id="cat-name" value={name} onChange={(e) => handleName(e.target.value)} placeholder="e.g. Hair & Styling" autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cat-slug">Slug</Label>
            <Input
              id="cat-slug"
              value={slug}
              onChange={(e) => {
                setSlugDirty(true);
                setSlug(e.target.value);
              }}
              placeholder="hair-styling"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cat-parent">Parent category</Label>
            <Select value={parentId} onValueChange={setParentId}>
              <SelectTrigger id="cat-parent">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_PARENT}>None (top level)</SelectItem>
                {parents.map((p) => (
                  <SelectItem key={p.categoryId} value={p.categoryId}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cat-sort">Sort order</Label>
              <Input
                id="cat-sort"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-active">Active</Label>
              <div className="flex h-9 items-center gap-2">
                <Switch id="cat-active" checked={active} onCheckedChange={setActive} />
                <span className="text-sm text-muted-foreground">{active ? 'Visible' : 'Hidden'}</span>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cat-icon">Icon</Label>
              <Select value={icon || NO_PARENT} onValueChange={(v) => setIcon(v === NO_PARENT ? '' : v)}>
                <SelectTrigger id="cat-icon">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_PARENT}>None</SelectItem>
                  {ICON_TOKENS.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-style">Booking style</Label>
              <Select value={bookingStyle} onValueChange={setBookingStyle}>
                <SelectTrigger id="cat-style">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="INSTANT_SLOT">Instant slot</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cat-tagline">Tagline</Label>
            <Input
              id="cat-tagline"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="e.g. Bridal · Party"
            />
          </div>
          <ImageUpload purpose="category" label="Category image" initialPreview={category?.imageUrl} onUploaded={setImageUrl} />
          <div className="space-y-1.5">
            <Label htmlFor="cat-reason">Reason</Label>
            <Textarea
              id="cat-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why are you making this change? (recorded in the audit log)"
            />
          </div>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Saving…' : editing ? 'Save changes' : 'Create category'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
