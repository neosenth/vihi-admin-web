import * as React from 'react';
import { Navigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth, type Action } from '@/lib/auth';
import { ChangePasswordPage } from '@/routes/login/change-password-page';
import { EmptyState } from '@/components/data/empty-state';

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status, staff } = useAuth();

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-muted border-t-primary" />
      </div>
    );
  }
  if (status === 'anonymous') return <Navigate to="/login" replace />;
  if (staff?.passwordResetRequired) return <ChangePasswordPage />;
  return <>{children}</>;
}

export function RequireAction({ action, children }: { action: Action; children: React.ReactNode }) {
  const { can } = useAuth();
  if (!can(action)) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="No access"
        description="Your role doesn't have permission to view this section."
      />
    );
  }
  return <>{children}</>;
}
