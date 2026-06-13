import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BadgeCheck,
  BarChart3,
  FileVideo,
  IdCard,
  KeyRound,
  LogOut,
  Search,
  Shield,
  Smartphone,
  UserPlus,
  UserCog,
  Users,
  Workflow,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ContentRow,
  GigRow,
  Overview,
  Staff,
  UserRow,
  VerificationAttempt,
  pageFromResponse,
  pagination,
  rpc,
} from './api';
import './styles.css';

const tokenKey = 'vihi.console.sessionToken';
const tokenStore = window.sessionStorage;

type View = 'overview' | 'users' | 'content' | 'gigs' | 'verification' | 'staff' | 'appUpdate';

type AuthState =
  | { status: 'anonymous' }
  | { status: 'challenge'; challengeId: string; staff?: Staff; totpEnrolled: boolean; enrollment?: { totpUri: string; secretDisplay: string } }
  | { status: 'authenticated'; token: string; staff: Staff };

function App() {
  const [auth, setAuth] = useState<AuthState>({ status: 'anonymous' });
  const [view, setView] = useState<View>('overview');

  useEffect(() => {
    const token = tokenStore.getItem(tokenKey);
    if (!token) return;
    rpc<{ }, { staff: Staff }>('/admin.v1.AdminSessionService/GetAdminMe', {}, { token })
      .then((res) => setAuth({ status: 'authenticated', token, staff: res.staff }))
      .catch(() => tokenStore.removeItem(tokenKey));
  }, []);

  if (auth.status !== 'authenticated') {
    return <Login auth={auth} setAuth={setAuth} />;
  }

  if (auth.staff.passwordResetRequired) {
    return <RequiredPasswordChange auth={auth} setAuth={setAuth} />;
  }

  const nav = [
    { id: 'overview' as const, label: 'Overview', icon: BarChart3 },
    { id: 'users' as const, label: 'Users', icon: Users },
    { id: 'content' as const, label: 'Content', icon: FileVideo },
    { id: 'gigs' as const, label: 'Gigs', icon: Workflow },
    { id: 'verification' as const, label: 'Verification', icon: BadgeCheck },
    { id: 'staff' as const, label: 'Staff', icon: UserCog },
    { id: 'appUpdate' as const, label: 'App Update', icon: Smartphone },
  ];

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <Shield size={26} />
          <div>
            <strong>ViHi Console</strong>
            <span>{auth.staff.role.replace('ADMIN_ROLE_', '').toLowerCase()}</span>
          </div>
        </div>
        <nav>
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.id} className={view === item.id ? 'active' : ''} onClick={() => setView(item.id)}>
                <Icon size={18} />
                {item.label}
              </button>
            );
          })}
        </nav>
        <button
          className="logout"
          onClick={() => {
            void rpc('/admin.v1.AdminSessionService/Logout', {}, { token: auth.token }).finally(() => {
              tokenStore.removeItem(tokenKey);
              setAuth({ status: 'anonymous' });
            });
          }}
        >
          <LogOut size={18} />
          Sign out
        </button>
      </aside>
      <main className="main">
        <header>
          <div>
            <h1>{nav.find((item) => item.id === view)?.label}</h1>
            <p>{auth.staff.displayName || auth.staff.email}</p>
          </div>
        </header>
        {view === 'overview' && <OverviewPanel token={auth.token} />}
        {view === 'users' && <UsersPanel token={auth.token} />}
        {view === 'content' && <ContentPanel token={auth.token} />}
        {view === 'gigs' && <GigsPanel token={auth.token} />}
        {view === 'verification' && <VerificationPanel token={auth.token} />}
        {view === 'staff' && <StaffPanel token={auth.token} />}
        {view === 'appUpdate' && <AppUpdatePanel token={auth.token} />}
      </main>
    </div>
  );
}

function Login({ auth, setAuth }: { auth: AuthState; setAuth: (state: AuthState) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const challenge = auth.status === 'challenge' ? auth : null;

  async function start(event: FormEvent) {
    event.preventDefault();
    setError('');
    try {
      const res = await rpc<{ email: string; password: string }, { loginChallengeId: string; totpEnrolled: boolean; staff: Staff }>(
        '/admin.v1.AdminSessionService/StartPasswordLogin',
        { email, password },
      );
      setAuth({ status: 'challenge', challengeId: res.loginChallengeId, staff: res.staff, totpEnrolled: res.totpEnrolled });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    }
  }

  async function enroll() {
    if (auth.status !== 'challenge') return;
    setError('');
    try {
      const res = await rpc<{ loginChallengeId: string }, { totpUri: string; secretDisplay: string }>(
        '/admin.v1.AdminSessionService/EnrollTotp',
        { loginChallengeId: auth.challengeId },
      );
      setAuth({ ...auth, enrollment: res });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enrollment failed');
    }
  }

  async function complete(event: FormEvent) {
    event.preventDefault();
    if (auth.status !== 'challenge') return;
    setError('');
    const procedure = auth.totpEnrolled
      ? '/admin.v1.AdminSessionService/CompleteTotpLogin'
      : '/admin.v1.AdminSessionService/VerifyTotpEnrollment';
    try {
      const res = await rpc<{ loginChallengeId: string; totpCode: string }, { sessionToken: string; staff: Staff }>(
        procedure,
        { loginChallengeId: auth.challengeId, totpCode: code },
      );
      tokenStore.setItem(tokenKey, res.sessionToken);
      setAuth({ status: 'authenticated', token: res.sessionToken, staff: res.staff });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    }
  }

  return (
    <div className="loginPage">
      <form className="loginPanel" onSubmit={auth.status === 'challenge' ? complete : start}>
        <div className="loginMark"><IdCard size={34} /></div>
        <h1>ViHi Console</h1>
        {auth.status === 'anonymous' ? (
          <>
            <label>Email<input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
            <label>Password<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="current-password" /></label>
            <button type="submit">Continue</button>
          </>
        ) : challenge ? (
          <>
            {!challenge.totpEnrolled && (
              <div className="enrollBox">
                {!challenge.enrollment ? (
                  <button type="button" onClick={enroll}>Set up authenticator</button>
                ) : (
                  <>
                    <QRCodeSVG value={challenge.enrollment.totpUri} size={160} />
                    <code>{challenge.enrollment.secretDisplay}</code>
                  </>
                )}
              </div>
            )}
            <label>Authenticator code<input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" /></label>
            <button type="submit">Sign in</button>
          </>
        ) : (
          <button type="button" onClick={() => setAuth({ status: 'anonymous' })}>Start again</button>
        )}
        {error && <p className="error">{error}</p>}
      </form>
    </div>
  );
}

function RequiredPasswordChange({ auth, setAuth }: { auth: Extract<AuthState, { status: 'authenticated' }>; setAuth: (state: AuthState) => void }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    try {
      const res = await rpc<{ currentPassword: string; newPassword: string }, { staff: Staff }>(
        '/admin.v1.AdminSessionService/ChangeOwnPassword',
        { currentPassword, newPassword },
        { token: auth.token },
      );
      setAuth({ ...auth, staff: res.staff });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password change failed');
    }
  }

  return (
    <div className="loginPage">
      <form className="loginPanel" onSubmit={submit}>
        <div className="loginMark"><KeyRound size={34} /></div>
        <h1>Set a new password</h1>
        <p className="hint">Create a permanent password before using ViHi Console.</p>
        <label>Temporary password<input value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} type="password" autoComplete="current-password" /></label>
        <label>New password<input value={newPassword} onChange={(e) => setNewPassword(e.target.value)} type="password" autoComplete="new-password" /></label>
        <label>Confirm password<input value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} type="password" autoComplete="new-password" /></label>
        <button type="submit">Update password</button>
        {error && <p className="error">{error}</p>}
      </form>
    </div>
  );
}

function OverviewPanel({ token }: { token: string }) {
  const { data, error, reload } = useRpc<{ overview: Overview }>('/admin.v1.AdminMetricsService/GetPlatformOverview', {}, token);
  const overview = data?.overview;
  return (
    <section>
      <Toolbar title="Platform" onRefresh={reload} />
      {error && <ErrorLine error={error} />}
      <div className="metrics">
        <Metric label="Users" value={overview?.totalUsers} />
        <Metric label="New users 24h" value={overview?.newUsers24h} />
        <Metric label="Banned users" value={overview?.bannedUsers} />
        <Metric label="Content 24h" value={overview?.contentPosts24h} />
        <Metric label="Gigs 24h" value={overview?.gigPosts24h} />
        <Metric label="Pending checks" value={overview?.pendingVerificationAttempts} />
      </div>
    </section>
  );
}

function UsersPanel({ token }: { token: string }) {
  const [query, setQuery] = useState('');
  const body = useMemo(() => ({ query, pagination: pagination(1, 25) }), [query]);
  const { data, error, reload } = useRpc<{ users: UserRow[]; pagination?: { totalItems?: number } }>('/admin.v1.AdminUserService/ListUsers', body, token);
  const users = pageFromResponse(data?.users || [], data?.pagination);
  async function ban(user: UserRow, banned: boolean) {
    const reason = window.prompt(banned ? 'Ban reason' : 'Unban reason') || '';
    if (!reason.trim()) return;
    await rpc(
      banned ? '/admin.v1.AdminUserService/BanUser' : '/admin.v1.AdminUserService/UnbanUser',
      banned
        ? { userId: user.id, reason, mutationReason: { reasonCode: 'manual_review', reason } }
        : { userId: user.id, mutationReason: { reasonCode: 'manual_review', reason } },
      { token },
    );
    reload();
  }
  return (
    <section>
      <SearchToolbar value={query} onChange={setQuery} title={`${users.totalItems} users`} onRefresh={reload} />
      {error && <ErrorLine error={error} />}
      <DataTable headers={['User', 'Role', 'State', 'Created', '']}>
        {users.items.map((user) => (
          <tr key={user.id}>
            <td><strong>{user.username}</strong><span>{user.email || user.phone || user.id}</span></td>
            <td>{cleanEnum(user.role)}</td>
            <td>{user.isBanned ? 'banned' : user.deletionPending ? 'deleting' : 'active'}</td>
            <td>{date(user.createdAt)}</td>
            <td className="actions"><button onClick={() => ban(user, !user.isBanned)}>{user.isBanned ? 'Unban' : 'Ban'}</button></td>
          </tr>
        ))}
      </DataTable>
    </section>
  );
}

function ContentPanel({ token }: { token: string }) {
  const [query, setQuery] = useState('');
  const body = useMemo(() => ({ query, pagination: pagination(1, 25) }), [query]);
  const { data, error, reload } = useRpc<{ content: ContentRow[]; pagination?: { totalItems?: number } }>('/admin.v1.AdminContentService/ListContent', body, token);
  async function moderate(row: ContentRow, action: 'HideContent' | 'RestoreContent' | 'TombstoneContent') {
    const reason = window.prompt('Reason') || '';
    if (!reason.trim()) return;
    await rpc(`/admin.v1.AdminContentService/${action}`, { contentId: row.contentId, reason: { reasonCode: 'manual_review', reason } }, { token });
    reload();
  }
  return (
    <section>
      <SearchToolbar value={query} onChange={setQuery} title="Content" onRefresh={reload} />
      {error && <ErrorLine error={error} />}
      <DataTable headers={['Content', 'State', 'Moderation', 'Updated', '']}>
        {(data?.content || []).map((row) => (
          <tr key={row.contentId}>
            <td><strong>{row.contentId.slice(0, 8)}</strong><span>{row.bodyText || row.creatorId}</span></td>
            <td>{cleanEnum(row.state)} / {cleanEnum(row.visibility)}</td>
            <td>{cleanEnum(row.moderationState)}</td>
            <td>{date(row.updatedAt)}</td>
            <td className="actions">
              <button onClick={() => moderate(row, 'HideContent')}>Hide</button>
              <button onClick={() => moderate(row, 'RestoreContent')}>Restore</button>
              <button className="danger" onClick={() => moderate(row, 'TombstoneContent')}>Tombstone</button>
            </td>
          </tr>
        ))}
      </DataTable>
    </section>
  );
}

function GigsPanel({ token }: { token: string }) {
  const [query, setQuery] = useState('');
  const body = useMemo(() => ({ query, pagination: pagination(1, 25) }), [query]);
  const { data, error, reload } = useRpc<{ gigs: GigRow[]; pagination?: { totalItems?: number } }>('/admin.v1.AdminGigService/ListGigs', body, token);
  async function cancel(row: GigRow) {
    const reason = window.prompt('Cancellation reason') || '';
    if (!reason.trim()) return;
    await rpc('/admin.v1.AdminGigService/CancelGig', { gigId: row.gigId, reason: { reasonCode: 'manual_review', reason } }, { token });
    reload();
  }
  return (
    <section>
      <SearchToolbar value={query} onChange={setQuery} title="Gigs" onRefresh={reload} />
      {error && <ErrorLine error={error} />}
      <DataTable headers={['Gig', 'Status', 'Budget', 'Updated', '']}>
        {(data?.gigs || []).map((row) => (
          <tr key={row.gigId}>
            <td><strong>{row.title || row.gigId.slice(0, 8)}</strong><span>{row.clientId}</span></td>
            <td>{cleanEnum(row.status)}</td>
            <td>{row.currency} {row.acceptedPrice || row.estimatedPrice || 0}</td>
            <td>{date(row.updatedAt)}</td>
            <td className="actions"><button className="danger" onClick={() => cancel(row)}>Cancel</button></td>
          </tr>
        ))}
      </DataTable>
    </section>
  );
}

function VerificationPanel({ token }: { token: string }) {
  const { data, error, reload } = useRpc<{ attempts: VerificationAttempt[] }>('/admin.v1.AdminVerificationService/ListVerificationAttempts', { pagination: pagination(1, 25) }, token);
  async function decide(row: VerificationAttempt, approved: boolean) {
    const reason = window.prompt(approved ? 'Approval reason' : 'Rejection reason') || '';
    if (!reason.trim()) return;
    await rpc('/admin.v1.AdminVerificationService/ApplyManualReviewDecision', {
      attemptId: row.id,
      approved,
      reason: { reasonCode: 'manual_review', reason },
    }, { token });
    reload();
  }
  return (
    <section>
      <Toolbar title="Verification queue" onRefresh={reload} />
      {error && <ErrorLine error={error} />}
      <DataTable headers={['Attempt', 'Type', 'Status', 'Updated', '']}>
        {(data?.attempts || []).map((row) => (
          <tr key={row.id}>
            <td><strong>{row.id.slice(0, 8)}</strong><span>{row.userId}</span></td>
            <td>{cleanEnum(row.verificationType)}</td>
            <td>{cleanEnum(row.status)}</td>
            <td>{date(row.updatedAt || row.createdAt)}</td>
            <td className="actions"><button onClick={() => decide(row, true)}>Approve</button><button className="danger" onClick={() => decide(row, false)}>Reject</button></td>
          </tr>
        ))}
      </DataTable>
    </section>
  );
}

function StaffPanel({ token }: { token: string }) {
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState('ADMIN_ROLE_SUPPORT');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const { data, error, reload } = useRpc<{ staff: Staff[] }>('/admin.v1.AdminStaffService/ListStaff', { pagination: pagination(1, 25) }, token);

  async function createStaff(event: FormEvent) {
    event.preventDefault();
    setTemporaryPassword('');
    const res = await rpc<{ email: string; displayName: string; role: string; reason: { reasonCode: string; reason: string } }, { staff: Staff; temporaryPassword: string }>(
      '/admin.v1.AdminStaffService/CreateStaffAccount',
      {
        email,
        displayName,
        role,
        reason: { reasonCode: 'staff_admin', reason: 'staff account created from console' },
      },
      { token },
    );
    setEmail('');
    setDisplayName('');
    setTemporaryPassword(res.temporaryPassword);
    reload();
  }

  async function resetPassword(row: Staff) {
    if (!window.confirm(`Reset password for ${row.email}?`)) return;
    const res = await rpc<{ staffMemberId: string; reason: { reasonCode: string; reason: string } }, { staff: Staff; temporaryPassword: string }>(
      '/admin.v1.AdminStaffService/ResetStaffPassword',
      { staffMemberId: row.id, reason: { reasonCode: 'staff_admin', reason: 'staff password reset from console' } },
      { token },
    );
    window.alert(`Temporary password for ${res.staff.email}:\n\n${res.temporaryPassword}`);
    reload();
  }

  async function resetTotp(row: Staff) {
    if (!window.confirm(`Reset authenticator setup for ${row.email}?`)) return;
    await rpc(
      '/admin.v1.AdminStaffService/ResetStaffTotp',
      { staffMemberId: row.id, reason: { reasonCode: 'staff_admin', reason: 'staff authenticator reset from console' } },
      { token },
    );
    reload();
  }

  async function changeRole(row: Staff) {
    const next = window.prompt('Role', row.role);
    if (!next || next === row.role) return;
    await rpc(
      '/admin.v1.AdminStaffService/UpdateStaffRole',
      { staffMemberId: row.id, role: next, reason: { reasonCode: 'staff_admin', reason: 'staff role changed from console' } },
      { token },
    );
    reload();
  }

  async function changeStatus(row: Staff, action: 'SuspendStaff' | 'RevokeStaffAccess') {
    const reason = window.prompt(action === 'SuspendStaff' ? 'Suspension reason' : 'Revocation reason') || '';
    if (!reason.trim()) return;
    await rpc(
      `/admin.v1.AdminStaffService/${action}`,
      { staffMemberId: row.id, reason: { reasonCode: 'staff_admin', reason } },
      { token },
    );
    reload();
  }

  return (
    <section>
      <Toolbar title="Staff" onRefresh={reload} />
      {error && <ErrorLine error={error} />}
      <form className="inlineForm" onSubmit={createStaff}>
        <UserPlus size={18} />
        <input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="work email" type="email" required />
        <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="display name" required />
        <select value={role} onChange={(event) => setRole(event.target.value)}>
          {staffRoles.map((item) => <option key={item} value={item}>{cleanEnum(item)}</option>)}
        </select>
        <button type="submit">Create</button>
      </form>
      {temporaryPassword && <div className="secretBox"><strong>Temporary password</strong><code>{temporaryPassword}</code></div>}
      <DataTable headers={['Staff', 'Role', 'Status', 'Last login', '']}>
        {(data?.staff || []).map((row) => (
          <tr key={row.id}>
            <td><strong>{row.displayName || row.email}</strong><span>{row.email}{row.linkedUserId ? ` / linked ${row.linkedUserId}` : ''}</span></td>
            <td>{cleanEnum(row.role)}</td>
            <td>{row.role === 'ADMIN_ROLE_OWNER' ? 'CLI managed' : row.passwordResetRequired ? 'password reset required' : cleanEnum(row.status)}</td>
            <td>{date(row.lastAdminLoginAt || 0)}</td>
            <td className="actions">
              {row.role === 'ADMIN_ROLE_OWNER' ? (
                <span>owner</span>
              ) : (
                <>
                  <button onClick={() => changeRole(row)}>Role</button>
                  <button onClick={() => resetPassword(row)}>Password</button>
                  <button onClick={() => resetTotp(row)}>TOTP</button>
                  <button onClick={() => changeStatus(row, 'SuspendStaff')}>Suspend</button>
                  <button className="danger" onClick={() => changeStatus(row, 'RevokeStaffAccess')}>Revoke</button>
                </>
              )}
            </td>
          </tr>
        ))}
      </DataTable>
    </section>
  );
}

type AppUpdatePolicy = {
  platform: string;
  // int64 fields arrive as strings over Connect JSON.
  minBuild?: string;
  latestBuild?: string;
  latestVersionLabel?: string;
  storeUrl?: string;
  message?: string;
  forceUpdate?: boolean;
  shorebirdEnabled?: boolean;
  blockShorebirdWhenStoreUpdate?: boolean;
  patchBetaRolloutPercent?: number;
  checkIntervalMinutes?: number;
  updatedAt?: string;
  updatedBy?: string;
};

function AppUpdatePanel({ token }: { token: string }) {
  const { data, error, reload } = useRpc<{ policies: AppUpdatePolicy[] }>(
    '/admin.v1.AdminAppUpdateService/ListAppUpdatePolicies',
    {},
    token,
  );
  const policies = data?.policies || [];
  const findPolicy = (platform: string): AppUpdatePolicy =>
    policies.find((p) => p.platform === platform) || { platform };
  return (
    <section>
      <Toolbar title="App Update Policy" onRefresh={reload} />
      {error && <ErrorLine error={error} />}
      <p className="hint">
        Build numbers are server-authoritative: a client whose build is below
        <strong> Min supported build</strong> (or with Force update on) is hard-blocked;
        below <strong>Latest build</strong> gets an optional nudge.
      </p>
      {['ios', 'android'].map((platform) => (
        <PolicyEditor key={platform} token={token} policy={findPolicy(platform)} onSaved={reload} />
      ))}
    </section>
  );
}

function PolicyEditor({ token, policy, onSaved }: { token: string; policy: AppUpdatePolicy; onSaved: () => void }) {
  const [form, setForm] = useState<AppUpdatePolicy>(policy);
  const [status, setStatus] = useState('');
  useEffect(() => {
    setForm(policy);
  }, [JSON.stringify(policy)]);

  function set<K extends keyof AppUpdatePolicy>(key: K, value: AppUpdatePolicy[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setStatus('Saving…');
    try {
      await rpc(
        '/admin.v1.AdminAppUpdateService/UpdateAppUpdatePolicy',
        {
          policy: {
            platform: form.platform,
            minBuild: String(form.minBuild || '0'),
            latestBuild: String(form.latestBuild || '0'),
            latestVersionLabel: form.latestVersionLabel || '',
            storeUrl: form.storeUrl || '',
            message: form.message || '',
            forceUpdate: !!form.forceUpdate,
            shorebirdEnabled: !!form.shorebirdEnabled,
            blockShorebirdWhenStoreUpdate: !!form.blockShorebirdWhenStoreUpdate,
            patchBetaRolloutPercent: Number(form.patchBetaRolloutPercent || 0),
            checkIntervalMinutes: Number(form.checkIntervalMinutes || 15),
          },
          reason: { reasonCode: 'app_policy', reason: `app update policy updated for ${form.platform} from console` },
        },
        { token },
      );
      setStatus('Saved');
      onSaved();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Save failed');
    }
  }

  return (
    <form className="card" onSubmit={save}>
      <h3>{form.platform.toUpperCase()}</h3>
      <div className="formGrid">
        <label>Min supported build
          <input value={form.minBuild ?? ''} inputMode="numeric" onChange={(e) => set('minBuild', e.target.value)} />
        </label>
        <label>Latest build
          <input value={form.latestBuild ?? ''} inputMode="numeric" onChange={(e) => set('latestBuild', e.target.value)} />
        </label>
        <label>Latest version label
          <input value={form.latestVersionLabel ?? ''} placeholder="1.2.3" onChange={(e) => set('latestVersionLabel', e.target.value)} />
        </label>
        <label>Store URL
          <input value={form.storeUrl ?? ''} placeholder="https://apps.apple.com/app/id…" onChange={(e) => set('storeUrl', e.target.value)} />
        </label>
        <label>Message (optional)
          <input value={form.message ?? ''} onChange={(e) => set('message', e.target.value)} />
        </label>
        <label>Patch rollout %
          <input value={String(form.patchBetaRolloutPercent ?? 0)} inputMode="numeric" onChange={(e) => set('patchBetaRolloutPercent', Number(e.target.value) || 0)} />
        </label>
        <label>Check interval (min)
          <input value={String(form.checkIntervalMinutes ?? 15)} inputMode="numeric" onChange={(e) => set('checkIntervalMinutes', Number(e.target.value) || 0)} />
        </label>
      </div>
      <label className="check"><input type="checkbox" checked={!!form.forceUpdate} onChange={(e) => set('forceUpdate', e.target.checked)} /> Force update (block all)</label>
      <label className="check"><input type="checkbox" checked={!!form.shorebirdEnabled} onChange={(e) => set('shorebirdEnabled', e.target.checked)} /> Shorebird patches enabled</label>
      <label className="check"><input type="checkbox" checked={!!form.blockShorebirdWhenStoreUpdate} onChange={(e) => set('blockShorebirdWhenStoreUpdate', e.target.checked)} /> Block patches when a store update exists</label>
      <div className="actions">
        <button type="submit">Save {form.platform}</button>
        {status && <span>{status}</span>}
        {form.updatedBy ? <span className="meta">last updated by {form.updatedBy}</span> : null}
      </div>
    </form>
  );
}

const staffRoles = [
  'ADMIN_ROLE_SUPER_ADMIN',
  'ADMIN_ROLE_ADMIN',
  'ADMIN_ROLE_MODERATOR',
  'ADMIN_ROLE_VERIFICATION_REVIEWER',
  'ADMIN_ROLE_SUPPORT',
  'ADMIN_ROLE_ANALYST',
];

function useRpc<T>(procedure: string, body: object, token: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setError('');
    rpc<object, T>(procedure, body, { token })
      .then((res) => !cancelled && setData(res))
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : 'Request failed'));
    return () => { cancelled = true; };
  }, [procedure, JSON.stringify(body), token, tick]);
  return { data, error, reload: () => setTick((value) => value + 1) };
}

function Toolbar({ title, onRefresh }: { title: string; onRefresh: () => void }) {
  return <div className="toolbar"><h2>{title}</h2><button onClick={onRefresh}>Refresh</button></div>;
}

function SearchToolbar({ title, value, onChange, onRefresh }: { title: string; value: string; onChange: (value: string) => void; onRefresh: () => void }) {
  return (
    <div className="toolbar">
      <h2>{title}</h2>
      <div className="search"><Search size={16} /><input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Search" /></div>
      <button onClick={onRefresh}>Refresh</button>
    </div>
  );
}

function DataTable({ headers, children }: { headers: string[]; children: React.ReactNode }) {
  return (
    <div className="tableWrap">
      <table>
        <thead><tr>{headers.map((head) => <th key={head}>{head}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function Metric({ label, value }: { label: string; value?: number }) {
  return <div className="metric"><span>{label}</span><strong>{value ?? '...'}</strong></div>;
}

function ErrorLine({ error }: { error: string }) {
  return <p className="errorLine">{error}</p>;
}

function date(value: number) {
  if (!value) return 'never';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value * 1000));
}

function cleanEnum(value?: string) {
  return (value || '').replace(/^[A-Z0-9]+_/, '').replace(/_/g, ' ').toLowerCase() || 'unknown';
}

createRoot(document.getElementById('root')!).render(<App />);
