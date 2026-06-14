import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { KeyRound, MoreHorizontal, RefreshCw, ShieldX, Smartphone, UserCheck, UserCog, UserPlus, Users as UsersIcon, UserX } from 'lucide-react';
import { useStaff, useStaffActions } from './queries';
import type { AdminRole, Staff } from '@/lib/types';
import { STAFF_ROLES } from '@/lib/types';
import { useAuth } from '@/lib/auth';
import { cleanEnum, formatDate, shortId } from '@/lib/format';
import { PageHeader } from '@/components/data/page-header';
import { DataTable } from '@/components/data/data-table';
import { EmptyState } from '@/components/data/empty-state';
import { ConfirmDialog } from '@/components/data/confirm-dialog';
import { CopyButton } from '@/components/data/copy-button';
import { StaffStatusBadge } from '@/components/status';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/sonner';

const OWNER_ROLE = 'ADMIN_ROLE_OWNER';

type RowAction = 'role' | 'resetPassword' | 'resetTotp' | 'suspend' | 'reinstate' | 'revoke';

export function StaffPage() {
  const { can } = useAuth();
  const manage = can('staff.manage');
  const { data, isLoading, isFetching, refetch } = useStaff();
  const actions = useStaffActions();
  const staff = data?.staff ?? [];

  const [createOpen, setCreateOpen] = React.useState(false);
  const [tempPassword, setTempPassword] = React.useState<{ title: string; email?: string; password: string } | null>(null);

  const [active, setActive] = React.useState<{ staff: Staff; action: RowAction } | null>(null);

  const columns = React.useMemo<ColumnDef<Staff>[]>(
    () => [
      {
        id: 'staff',
        header: 'Staff',
        enableSorting: false,
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div className="min-w-0">
              <div className="font-medium">{s.displayName || s.email}</div>
              <div className="truncate text-xs text-muted-foreground">
                {s.email}
                {s.linkedUserId ? ` · ${shortId(s.linkedUserId)}` : ''}
              </div>
            </div>
          );
        },
      },
      {
        id: 'role',
        header: 'Role',
        enableSorting: false,
        cell: ({ row }) =>
          row.original.role === OWNER_ROLE ? (
            <Badge tone="primary">owner</Badge>
          ) : (
            <Badge tone="muted">{cleanEnum(row.original.role)}</Badge>
          ),
      },
      {
        id: 'status',
        header: 'Status',
        enableSorting: false,
        cell: ({ row }) => (
          <StaffStatusBadge status={row.original.status} passwordResetRequired={row.original.passwordResetRequired} />
        ),
      },
      {
        id: 'lastLogin',
        header: 'Last login',
        enableSorting: false,
        cell: ({ row }) => <span className="text-muted-foreground">{formatDate(row.original.lastAdminLoginAt)}</span>,
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) => {
          const s = row.original;
          if (!manage || s.role === OWNER_ROLE) return null;
          return (
            <div className="flex justify-end">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm">
                    <MoreHorizontal />
                    <span className="sr-only">Actions</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => setActive({ staff: s, action: 'role' })}>
                    <UserCog /> Change role
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setActive({ staff: s, action: 'resetPassword' })}>
                    <KeyRound /> Reset password
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setActive({ staff: s, action: 'resetTotp' })}>
                    <Smartphone /> Reset TOTP
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {s.status === 'STAFF_STATUS_ACTIVE' && (
                    <DropdownMenuItem onSelect={() => setActive({ staff: s, action: 'suspend' })}>
                      <UserX /> Suspend
                    </DropdownMenuItem>
                  )}
                  {s.status === 'STAFF_STATUS_SUSPENDED' && (
                    <DropdownMenuItem onSelect={() => setActive({ staff: s, action: 'reinstate' })}>
                      <UserCheck /> Reinstate
                    </DropdownMenuItem>
                  )}
                  {s.status !== 'STAFF_STATUS_REVOKED' && (
                    <DropdownMenuItem destructive onSelect={() => setActive({ staff: s, action: 'revoke' })}>
                      <ShieldX /> Revoke access
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    [manage],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff"
        description="Admin console accounts and their roles"
        actions={
          <>
            <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={isFetching ? 'animate-spin' : ''} />
              Refresh
            </Button>
            {manage && (
              <Button onClick={() => setCreateOpen(true)}>
                <UserPlus />
                New staff
              </Button>
            )}
          </>
        }
      />

      <DataTable
        columns={columns}
        data={staff}
        loading={isLoading}
        getRowId={(s) => s.id}
        emptyState={<EmptyState icon={UsersIcon} title="No staff accounts" description="Create a staff account to grant console access." />}
      />

      {manage && (
        <CreateStaffDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          onCreate={async (v) => {
            const res = await actions.create.mutateAsync(v);
            toast.success('Staff account created');
            setTempPassword({ title: 'Staff account created', email: res.staff.email, password: res.temporaryPassword });
          }}
        />
      )}

      {manage && active?.action === 'role' && (
        <ChangeRoleDialog
          staff={active.staff}
          onOpenChange={(o) => !o && setActive(null)}
          onSubmit={async (role, reason) => {
            await actions.updateRole.mutateAsync({ staffMemberId: active.staff.id, role, reason });
            toast.success('Role updated');
          }}
        />
      )}

      {manage && active?.action === 'resetPassword' && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setActive(null)}
          title="Reset password"
          description={`Issue a new temporary password for ${active.staff.displayName || active.staff.email}? Their current password stops working immediately.`}
          confirmLabel="Reset password"
          requireReason
          onConfirm={async (reason) => {
            const res = await actions.resetPassword.mutateAsync({ staffMemberId: active.staff.id, reason });
            toast.success('Password reset');
            setTempPassword({ title: 'Temporary password issued', email: active.staff.email, password: res.temporaryPassword });
          }}
        />
      )}

      {manage && active?.action === 'resetTotp' && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setActive(null)}
          title="Reset TOTP"
          description={`Remove the authenticator app for ${active.staff.displayName || active.staff.email}? They will re-enrol on next sign-in.`}
          confirmLabel="Reset TOTP"
          requireReason
          onConfirm={async (reason) => {
            await actions.resetTotp.mutateAsync({ staffMemberId: active.staff.id, reason });
            toast.success('TOTP reset');
          }}
        />
      )}

      {manage && active?.action === 'suspend' && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setActive(null)}
          title="Suspend staff"
          description={`Suspend ${active.staff.displayName || active.staff.email}? They will be signed out and lose console access until reinstated.`}
          confirmLabel="Suspend"
          requireReason
          onConfirm={async (reason) => {
            await actions.suspend.mutateAsync({ staffMemberId: active.staff.id, reason });
            toast.success('Staff suspended');
          }}
        />
      )}

      {manage && active?.action === 'reinstate' && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setActive(null)}
          title="Reinstate staff"
          description={`Restore console access for ${active.staff.displayName || active.staff.email}? They will be able to sign in again.`}
          confirmLabel="Reinstate"
          requireReason
          onConfirm={async (reason) => {
            await actions.reinstate.mutateAsync({ staffMemberId: active.staff.id, reason });
            toast.success('Staff reinstated');
          }}
        />
      )}

      {manage && active?.action === 'revoke' && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setActive(null)}
          title="Revoke access"
          description={`Permanently revoke console access for ${active.staff.displayName || active.staff.email}? This cannot be undone from the console.`}
          confirmLabel="Revoke access"
          destructive
          requireReason
          onConfirm={async (reason) => {
            await actions.revoke.mutateAsync({ staffMemberId: active.staff.id, reason });
            toast.success('Access revoked');
          }}
        />
      )}

      <TempPasswordDialog data={tempPassword} onOpenChange={(o) => !o && setTempPassword(null)} />
    </div>
  );
}

function CreateStaffDialog({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (v: { email: string; displayName: string; role: AdminRole | string; reason: string }) => Promise<void>;
}) {
  const [email, setEmail] = React.useState('');
  const [displayName, setDisplayName] = React.useState('');
  const [role, setRole] = React.useState<AdminRole | string>(STAFF_ROLES[0]);
  const [reason, setReason] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (open) {
      setEmail('');
      setDisplayName('');
      setRole(STAFF_ROLES[0]);
      setReason('');
      setError('');
      setSubmitting(false);
    }
  }, [open]);

  async function handleSubmit() {
    if (!email.trim() || !displayName.trim()) {
      setError('Email and display name are required.');
      return;
    }
    if (!reason.trim()) {
      setError('A reason is required.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onCreate({ email: email.trim(), displayName: displayName.trim(), role, reason: reason.trim() });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create staff account.');
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !submitting && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New staff account</DialogTitle>
          <DialogDescription>A temporary password will be generated for the new account.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="staff-email">Email</Label>
            <Input
              id="staff-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="person@vihi.app"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="staff-name">Display name</Label>
            <Input id="staff-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Full name" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="staff-role">Role</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger id="staff-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STAFF_ROLES.map((r) => (
                  <SelectItem key={r} value={r} className="capitalize">
                    {cleanEnum(r)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="staff-reason">Reason</Label>
            <Textarea
              id="staff-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why is this account being created? (recorded in the audit log)"
            />
          </div>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Creating…' : 'Create account'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ChangeRoleDialog({
  staff,
  onOpenChange,
  onSubmit,
}: {
  staff: Staff;
  onOpenChange: (open: boolean) => void;
  onSubmit: (role: AdminRole | string, reason: string) => Promise<void>;
}) {
  const [role, setRole] = React.useState<AdminRole | string>(
    STAFF_ROLES.includes(staff.role as AdminRole) ? staff.role : STAFF_ROLES[0],
  );
  const [reason, setReason] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  async function handleSubmit() {
    if (!reason.trim()) {
      setError('A reason is required.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(role, reason.trim());
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update role.');
      setSubmitting(false);
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !submitting && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change role</DialogTitle>
          <DialogDescription>{staff.displayName || staff.email}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="role-select">Role</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger id="role-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STAFF_ROLES.map((r) => (
                  <SelectItem key={r} value={r} className="capitalize">
                    {cleanEnum(r)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="role-reason">Reason</Label>
            <Textarea
              id="role-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why are you changing this role? (recorded in the audit log)"
              autoFocus
            />
          </div>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Saving…' : 'Update role'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TempPasswordDialog({
  data,
  onOpenChange,
}: {
  data: { title: string; email?: string; password: string } | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={!!data} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{data?.title ?? 'Temporary password'}</DialogTitle>
          <DialogDescription>
            Copy this temporary password and share it securely{data?.email ? ` with ${data.email}` : ''}. It will not be shown
            again.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2">
          <code className="break-all font-mono text-sm">{data?.password}</code>
          {data?.password && <CopyButton value={data.password} label="Copy password" />}
        </div>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
