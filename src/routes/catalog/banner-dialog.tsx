import * as React from 'react';
import type { BannerInput } from './queries';
import type { AdminHomeBanner } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ImageUpload, IMAGE_SPECS } from './image-upload';

/** Home-screen slots the Flutter client renders. */
const PLACEMENTS = ['HERO', 'PROMO'] as const;

export function BannerDialog({
  open,
  onOpenChange,
  banner,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  banner?: AdminHomeBanner;
  onSubmit: (input: BannerInput, reason: string) => Promise<void>;
}) {
  const editing = !!banner;
  const [placement, setPlacement] = React.useState<string>('HERO');
  const [title, setTitle] = React.useState('');
  const [subtitle, setSubtitle] = React.useState('');
  const [badge, setBadge] = React.useState('');
  const [ctaLabel, setCtaLabel] = React.useState('');
  const [ctaDeeplink, setCtaDeeplink] = React.useState('');
  const [priceHint, setPriceHint] = React.useState('');
  const [sortOrder, setSortOrder] = React.useState('0');
  const [active, setActive] = React.useState(true);
  const [imageUrl, setImageUrl] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (!open) return;
    setPlacement(banner?.placement || 'HERO');
    setTitle(banner?.title ?? '');
    setSubtitle(banner?.subtitle ?? '');
    setBadge(banner?.badge ?? '');
    setCtaLabel(banner?.ctaLabel ?? '');
    setCtaDeeplink(banner?.ctaDeeplink ?? '');
    setPriceHint(banner?.priceHint ?? '');
    setSortOrder(String(banner?.sortOrder ?? 0));
    setActive(banner?.active ?? true);
    setImageUrl('');
    setReason('');
    setError('');
    setSubmitting(false);
  }, [open, banner]);

  async function handleSubmit() {
    if (!placement) {
      setError('Placement is required.');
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
          bannerId: banner?.bannerId,
          placement,
          title: title.trim() || undefined,
          subtitle: subtitle.trim() || undefined,
          badge: badge.trim() || undefined,
          ctaLabel: ctaLabel.trim() || undefined,
          ctaDeeplink: ctaDeeplink.trim() || undefined,
          priceHint: priceHint.trim() || undefined,
          sortOrder: Number(sortOrder) || 0,
          active,
          imageUrl: imageUrl || undefined,
        },
        reason.trim(),
      );
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save banner.');
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !submitting && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit banner' : 'New banner'}</DialogTitle>
          <DialogDescription>
            {editing ? 'Update this home-screen banner.' : 'Add a banner to the app home screen.'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ban-placement">Placement</Label>
              <Select value={placement} onValueChange={setPlacement}>
                <SelectTrigger id="ban-placement">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLACEMENTS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ban-sort">Sort order</Label>
              <Input id="ban-sort" type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ban-badge">Badge</Label>
            <Input id="ban-badge" value={badge} onChange={(e) => setBadge(e.target.value)} placeholder="e.g. TRENDING ON TAKES" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ban-title">Title</Label>
            <Input id="ban-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Headline" autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ban-subtitle">Subtitle</Label>
            <Input id="ban-subtitle" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ban-cta">CTA label</Label>
              <Input id="ban-cta" value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} placeholder="e.g. Explore Takes" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ban-deeplink">CTA deeplink</Label>
              <Input id="ban-deeplink" value={ctaDeeplink} onChange={(e) => setCtaDeeplink(e.target.value)} placeholder="e.g. takes / discover" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ban-price">Price hint</Label>
              <Input id="ban-price" value={priceHint} onChange={(e) => setPriceHint(e.target.value)} placeholder="e.g. From ₹2,999" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ban-active">Active</Label>
              <div className="flex h-9 items-center gap-2">
                <Switch id="ban-active" checked={active} onCheckedChange={setActive} />
                <span className="text-sm text-muted-foreground">{active ? 'Visible' : 'Hidden'}</span>
              </div>
            </div>
          </div>
          <ImageUpload
            purpose="banner"
            spec={placement === 'PROMO' ? IMAGE_SPECS.bannerPromo : IMAGE_SPECS.bannerHero}
            label="Banner image"
            initialPreview={banner?.imageUrl}
            onUploaded={setImageUrl}
          />
          <div className="space-y-1.5">
            <Label htmlFor="ban-reason">Reason</Label>
            <Textarea
              id="ban-reason"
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
            {submitting ? 'Saving…' : editing ? 'Save changes' : 'Create banner'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
