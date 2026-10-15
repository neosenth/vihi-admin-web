import * as React from 'react';
import { rpc, setAuthToken, setUnauthorizedHandler } from './rpc';
import type { AdminRole, Staff } from './types';

const TOKEN_KEY = 'vihi.console.sessionToken';
const IDLE_MS = 30 * 60 * 1000; // auto sign-out after 30 minutes of inactivity

type Status = 'loading' | 'anonymous' | 'authenticated';

type AuthContextValue = {
  status: Status;
  staff: Staff | null;
  token: string | null;
  signIn: (token: string, staff: Staff) => void;
  signOut: () => void;
  setStaff: (staff: Staff) => void;
  can: (action: Action) => boolean;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);

// ---- RBAC (mirrors admin-service RequireAny rules) ---------------------------

const R = {
  OWNER: 'ADMIN_ROLE_OWNER',
  SUPER: 'ADMIN_ROLE_SUPER_ADMIN',
  ADMIN: 'ADMIN_ROLE_ADMIN',
  MOD: 'ADMIN_ROLE_MODERATOR',
  VR: 'ADMIN_ROLE_VERIFICATION_REVIEWER',
  SUP: 'ADMIN_ROLE_SUPPORT',
  AN: 'ADMIN_ROLE_ANALYST',
} satisfies Record<string, AdminRole>;

export type Action =
  | 'metrics.view'
  | 'users.view'
  | 'users.ban'
  | 'users.revokeSessions'
  | 'users.revealContact'
  | 'users.manageImportClaim'
  | 'content.view'
  | 'content.moderate'
  | 'payments.view'
  | 'payments.resolveDispute'
  | 'payments.forceRefund'
  | 'payments.retryPayout'
  | 'payments.cancelInflight'
  | 'verification.view'
  | 'verification.viewEvidence'
  | 'verification.revoke'
  | 'catalog.view'
  | 'catalog.manage'
  | 'providers.view'
  | 'providers.moderate'
  | 'staff.manage'
  | 'appUpdate.manage'
  | 'audit.view';

const CAN: Record<Action, AdminRole[]> = {
  'metrics.view': [R.OWNER, R.SUPER, R.ADMIN, R.AN],
  'users.view': [R.OWNER, R.SUPER, R.ADMIN, R.MOD, R.VR, R.SUP, R.AN],
  'users.ban': [R.OWNER, R.SUPER, R.ADMIN, R.MOD],
  'users.revokeSessions': [R.OWNER, R.SUPER, R.ADMIN, R.SUP],
  'users.revealContact': [R.OWNER, R.SUPER, R.SUP],
  'users.manageImportClaim': [R.OWNER, R.SUPER, R.ADMIN],
  'content.view': [R.OWNER, R.SUPER, R.ADMIN, R.MOD, R.SUP, R.AN],
  'content.moderate': [R.OWNER, R.SUPER, R.ADMIN, R.MOD],
  // Payments / disputes / payouts (celebrations pivot). Support staff get view +
  // resolve + force-refund + retry-payout; the cutover sweep is Owner/SuperAdmin.
  'payments.view': [R.OWNER, R.SUPER, R.ADMIN, R.SUP, R.AN],
  'payments.resolveDispute': [R.OWNER, R.SUPER, R.ADMIN, R.SUP],
  'payments.forceRefund': [R.OWNER, R.SUPER, R.ADMIN, R.SUP],
  'payments.retryPayout': [R.OWNER, R.SUPER, R.ADMIN, R.SUP],
  'payments.cancelInflight': [R.OWNER, R.SUPER],
  'verification.view': [R.OWNER, R.SUPER, R.ADMIN, R.VR, R.SUP],
  // Raw biometric/Digio evidence — admin-tier + verification reviewer only (not Support).
  'verification.viewEvidence': [R.OWNER, R.SUPER, R.ADMIN, R.VR],
  'verification.revoke': [R.OWNER, R.SUPER, R.ADMIN, R.VR],
  // Curated service catalog + provider moderation (mirrors the admin-service
  // AdminCatalogService per-method RequireAny rules). Viewing categories/providers
  // is broad; category mutations are Admin+; provider moderation adds Moderator.
  'catalog.view': [R.OWNER, R.SUPER, R.ADMIN, R.SUP, R.AN],
  'catalog.manage': [R.OWNER, R.SUPER, R.ADMIN],
  'providers.view': [R.OWNER, R.SUPER, R.ADMIN, R.MOD, R.SUP, R.AN],
  'providers.moderate': [R.OWNER, R.SUPER, R.ADMIN, R.MOD],
  'staff.manage': [R.OWNER, R.SUPER],
  'appUpdate.manage': [R.OWNER, R.SUPER, R.ADMIN],
  'audit.view': [R.OWNER, R.SUPER, R.ADMIN, R.AN],
};

function readToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = React.useState<Status>('loading');
  const [staff, setStaffState] = React.useState<Staff | null>(null);
  const [token, setToken] = React.useState<string | null>(null);

  const signOut = React.useCallback(() => {
    const current = readToken();
    if (current) {
      void rpc('/admin.v1.AdminSessionService/Logout', {}, { token: current }).catch(() => {});
    }
    try {
      window.sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
    setAuthToken(null);
    setToken(null);
    setStaffState(null);
    setStatus('anonymous');
  }, []);

  const signIn = React.useCallback((newToken: string, newStaff: Staff) => {
    try {
      window.sessionStorage.setItem(TOKEN_KEY, newToken);
    } catch {
      /* ignore */
    }
    setAuthToken(newToken);
    setToken(newToken);
    setStaffState(newStaff);
    setStatus('authenticated');
  }, []);

  // Bootstrap from a persisted token.
  React.useEffect(() => {
    setUnauthorizedHandler(() => signOut());
    const existing = readToken();
    if (!existing) {
      setStatus('anonymous');
      return;
    }
    setAuthToken(existing);
    rpc<{ staff: Staff }>('/admin.v1.AdminSessionService/GetAdminMe', {}, { token: existing })
      .then((res) => {
        setToken(existing);
        setStaffState(res.staff);
        setStatus('authenticated');
      })
      .catch(() => {
        try {
          window.sessionStorage.removeItem(TOKEN_KEY);
        } catch {
          /* ignore */
        }
        setAuthToken(null);
        setStatus('anonymous');
      });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  // Idle auto-logout for this privileged tool.
  React.useEffect(() => {
    if (status !== 'authenticated') return;
    let timer: number;
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => signOut(), IDLE_MS);
    };
    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [status, signOut]);

  const can = React.useCallback(
    (action: Action) => {
      const role = staff?.role as AdminRole | undefined;
      if (!role) return false;
      return CAN[action].includes(role);
    },
    [staff],
  );

  const value: AuthContextValue = { status, staff, token, signIn, signOut, setStaff: setStaffState, can };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
