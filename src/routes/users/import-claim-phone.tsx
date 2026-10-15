import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, rpc } from '@/lib/rpc';
import { maskContact } from '@/lib/format';
import { DetailRow, DetailSection } from '@/components/data/detail';
import { ConfirmDialog } from '@/components/data/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/sonner';

type ImportAccount = { userId: string; instagramHandle: string; username: string; claimPhone: string; claimed: boolean };

export function ImportClaimPhone({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const key = ['import-claim', userId];
  const [phone, setPhone] = React.useState('');
  const [confirm, setConfirm] = React.useState(false);
  const { data, error, isLoading } = useQuery({
    queryKey: key,
    queryFn: () => rpc<ImportAccount>('/professional-migrations/account', { userId }),
    retry: false,
  });
  const update = useMutation({
    mutationFn: (reason: string) => rpc<ImportAccount>('/professional-migrations/claim-phone', {
      userId, expectedClaimPhone: data?.claimPhone, claimPhone: phone.trim(),
      reason, requestId: crypto.randomUUID(),
    }),
    onSuccess: (account) => {
      qc.setQueryData(key, account);
      setPhone('');
      toast.success('Claim phone updated. The professional can verify this number to claim the account.');
    },
    onError: () => { qc.invalidateQueries({ queryKey: key }); },
  });
  if (error instanceof ApiError && error.status === 404) return null;
  if (isLoading) return null;
  if (error) return <DetailSection title="Account claim"><p className="text-sm text-destructive">Could not load account claim details.</p></DetailSection>;
  if (!data) return null;
  const placeholder = data.claimPhone.startsWith('+000');
  const valid = /^\+[1-9][0-9]{7,14}$/.test(phone.trim());
  return (
    <DetailSection title="Account claim">
      <div className="divide-y">
        <DetailRow label="Instagram">@{data.instagramHandle}</DetailRow>
        <DetailRow label="Claim phone">{placeholder ? 'Awaiting real phone number' : maskContact(data.claimPhone)}</DetailRow>
        <DetailRow label="Status">{data.claimed ? 'Claimed by professional' : 'Unclaimed'}</DetailRow>
      </div>
      {!data.claimed && (
        <div className="mt-3 space-y-2">
          <Label htmlFor={`claim-phone-${userId}`}>Professional’s real phone number</Label>
          <Input id={`claim-phone-${userId}`} type="tel" autoComplete="off" placeholder="+919876543210" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={update.isPending} />
          <p className="text-xs text-muted-foreground">Use the country code. The professional must verify this number by OTP to claim the account.</p>
          <Button size="sm" variant="outline" disabled={!valid || phone.trim() === data.claimPhone || update.isPending} onClick={() => setConfirm(true)}>Update claim phone</Button>
        </div>
      )}
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Update claim phone" description="Reserve this phone number for the professional’s account claim. This change is recorded in the audit log." confirmLabel="Update claim phone" requireReason onConfirm={(reason) => update.mutateAsync(reason).then(() => undefined)} />
    </DetailSection>
  );
}
