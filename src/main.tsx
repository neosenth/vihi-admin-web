import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BadgeCheck,
  BarChart3,
  FileVideo,
  IdCard,
  LogOut,
  Search,
  Shield,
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

type View = 'overview' | 'users' | 'content' | 'gigs' | 'verification' | 'staff';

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

  const nav = [
    { id: 'overview' as const, label: 'Overview', icon: BarChart3 },
    { id: 'users' as const, label: 'Users', icon: Users },
    { id: 'content' as const, label: 'Content', icon: FileVideo },
    { id: 'gigs' as const, label: 'Gigs', icon: Workflow },
    { id: 'verification' as const, label: 'Verification', icon: BadgeCheck },
    { id: 'staff' as const, label: 'Staff', icon: UserCog },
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
  const { data, error, reload } = useRpc<{ staff: Staff[] }>('/admin.v1.AdminStaffService/ListStaff', { pagination: pagination(1, 25) }, token);
  return (
    <section>
      <Toolbar title="Staff" onRefresh={reload} />
      {error && <ErrorLine error={error} />}
      <DataTable headers={['Staff', 'Role', 'Status', 'Last login']}>
        {(data?.staff || []).map((row) => (
          <tr key={row.id}>
            <td><strong>{row.displayName || row.email}</strong><span>{row.email}</span></td>
            <td>{cleanEnum(row.role)}</td>
            <td>{cleanEnum(row.status)}</td>
            <td>{date(row.lastAdminLoginAt || 0)}</td>
          </tr>
        ))}
      </DataTable>
    </section>
  );
}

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
