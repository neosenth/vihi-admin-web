import * as React from 'react';
import { KeyRound } from 'lucide-react';
import { rpc } from '@/lib/rpc';
import { useAuth } from '@/lib/auth';
import type { Staff } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AuthShell, Field } from './login-page';

export function ChangePasswordPage() {
  const { token, setStaff } = useAuth();
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await rpc<{ staff: Staff }>(
        '/admin.v1.AdminSessionService/ChangeOwnPassword',
        { currentPassword, newPassword },
        { token },
      );
      setStaff(res.staff);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password change failed.');
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
        <KeyRound className="size-4" />
        Set a permanent password before continuing.
      </div>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Temporary password">
          <Input value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} type="password" autoComplete="current-password" required autoFocus />
        </Field>
        <Field label="New password">
          <Input value={newPassword} onChange={(e) => setNewPassword(e.target.value)} type="password" autoComplete="new-password" required />
        </Field>
        <Field label="Confirm new password">
          <Input value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} type="password" autoComplete="new-password" required />
        </Field>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'Updating…' : 'Update password'}
        </Button>
        {error && <p className="text-center text-sm text-destructive">{error}</p>}
      </form>
    </AuthShell>
  );
}
