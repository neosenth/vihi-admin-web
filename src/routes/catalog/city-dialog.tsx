import * as React from 'react';
import type { ServedAreaInput } from './queries';
import type { AdminServedArea } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ImageUpload, IMAGE_SPECS } from './image-upload';

export function CityDialog({
  open,
  onOpenChange,
  area,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  area?: AdminServedArea;
  onSubmit: (input: ServedAreaInput, reason: string) => Promise<void>;
}) {
  const editing = !!area;
  const [city, setCity] = React.useState('');
  const [displayName, setDisplayName] = React.useState('');
  const [tagline, setTagline] = React.useState('');
  const [centerLat, setCenterLat] = React.useState('');
  const [centerLng, setCenterLng] = React.useState('');
  const [radiusKm, setRadiusKm] = React.useState('30');
  const [sortOrder, setSortOrder] = React.useState('0');
  const [active, setActive] = React.useState(true);
  const [imageUrl, setImageUrl] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (!open) return;
    setCity(area?.city ?? '');
    setDisplayName(area?.displayName ?? '');
    setTagline(area?.tagline ?? '');
    setCenterLat(area?.centerLat != null ? String(area.centerLat) : '');
    setCenterLng(area?.centerLng != null ? String(area.centerLng) : '');
    setRadiusKm(String(area?.radiusKm ?? 30));
    setSortOrder(String(area?.sortOrder ?? 0));
    setActive(area?.active ?? true);
    setImageUrl('');
    setReason('');
    setError('');
    setSubmitting(false);
  }, [open, area]);

  async function handleSubmit() {
    if (!city.trim()) {
      setError('City is required.');
      return;
    }
    const lat = Number(centerLat);
    const lng = Number(centerLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
      setError('A valid center latitude and longitude are required.');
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
          id: area?.id,
          city: city.trim(),
          displayName: displayName.trim() || undefined,
          tagline: tagline.trim() || undefined,
          centerLat: lat,
          centerLng: lng,
          radiusKm: Number(radiusKm) || 0,
          sortOrder: Number(sortOrder) || 0,
          active,
          imageUrl: imageUrl || undefined,
        },
        reason.trim(),
      );
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save city.');
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !submitting && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit city' : 'New city'}</DialogTitle>
          <DialogDescription>
            {editing
              ? 'Update this serviceable city and its location-picker card.'
              : 'Add a serviceable city. It appears as a card on the app first-launch location picker.'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="city-city">City (key)</Label>
              <Input id="city-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Bengaluru" autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="city-display">Display name</Label>
              <Input id="city-display" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Defaults to city" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="city-tagline">Tagline</Label>
            <Input id="city-tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="e.g. At-home beauty, on demand" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="city-lat">Center lat</Label>
              <Input id="city-lat" type="number" value={centerLat} onChange={(e) => setCenterLat(e.target.value)} placeholder="12.9716" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="city-lng">Center lng</Label>
              <Input id="city-lng" type="number" value={centerLng} onChange={(e) => setCenterLng(e.target.value)} placeholder="77.5946" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="city-radius">Radius (km)</Label>
              <Input id="city-radius" type="number" value={radiusKm} onChange={(e) => setRadiusKm(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="city-sort">Sort order</Label>
              <Input id="city-sort" type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="city-active">Active</Label>
              <div className="flex h-9 items-center gap-2">
                <Switch id="city-active" checked={active} onCheckedChange={setActive} />
                <span className="text-sm text-muted-foreground">{active ? 'Visible' : 'Hidden'}</span>
              </div>
            </div>
          </div>
          <ImageUpload
            purpose="city"
            spec={IMAGE_SPECS.city}
            label="City card image"
            initialPreview={area?.imageUrl}
            onUploaded={setImageUrl}
          />
          <div className="space-y-1.5">
            <Label htmlFor="city-reason">Reason</Label>
            <Textarea
              id="city-reason"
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
            {submitting ? 'Saving…' : editing ? 'Save changes' : 'Create city'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
