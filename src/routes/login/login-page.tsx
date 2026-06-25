import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ShieldCheck } from 'lucide-react';
import { rpc } from '@/lib/rpc';
import { useAuth } from '@/lib/auth';
import type { Staff } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Challenge = {
  id: string;
  totpEnrolled: boolean;
  enrollment?: { totpUri: string; secretDisplay: string };
};

function errMessage(err: unknown) {
  return err instanceof Error ? err.message : 'Something went wrong';
}

export function LoginPage() {
  const { status, signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  // Uncontrolled: a controlled value fights password-manager autofill on mount
  // (Bitwarden's fill races React's first commit and only the first digit sticks).
  const codeRef = React.useRef<HTMLInputElement>(null);
  const [challenge, setChallenge] = React.useState<Challenge | null>(null);
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (status === 'authenticated') navigate('/overview', { replace: true });
  }, [status, navigate]);

  // Move focus to the code field once the TOTP step is interactable. (The input
  // can't use autoFocus: it stays mounted across steps, so autoFocus — which
  // only fires on mount — would never re-trigger when the challenge appears.)
  const codeReady = !!challenge && (challenge.totpEnrolled || !!challenge.enrollment);
  React.useEffect(() => {
    if (codeReady) codeRef.current?.focus();
  }, [codeReady]);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await rpc<{ loginChallengeId: string; totpEnrolled: boolean; staff: Staff }>(
        '/admin.v1.AdminSessionService/StartPasswordLogin',
        { email, password },
      );
      setChallenge({ id: res.loginChallengeId, totpEnrolled: res.totpEnrolled });
    } catch (err) {
      setError(errMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function enroll() {
    if (!challenge) return;
    setBusy(true);
    setError('');
    try {
      const res = await rpc<{ totpUri: string; secretDisplay: string }>(
        '/admin.v1.AdminSessionService/EnrollTotp',
        { loginChallengeId: challenge.id },
      );
      setChallenge({ ...challenge, enrollment: res });
    } catch (err) {
      setError(errMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function complete(e: React.FormEvent) {
    e.preventDefault();
    if (!challenge) return;
    setBusy(true);
    setError('');
    const procedure = challenge.totpEnrolled
      ? '/admin.v1.AdminSessionService/CompleteTotpLogin'
      : '/admin.v1.AdminSessionService/VerifyTotpEnrollment';
    const code = (codeRef.current?.value ?? '').replace(/\D/g, '');
    try {
      const res = await rpc<{ sessionToken: string; staff: Staff }>(procedure, {
        loginChallengeId: challenge.id,
        totpCode: code,
      });
      signIn(res.sessionToken, res.staff);
      navigate('/overview', { replace: true });
    } catch (err) {
      setError(errMessage(err));
    } finally {
      setBusy(false);
    }
  }

  // One stable form for both steps. The email + password fields stay mounted
  // (only visually hidden on the TOTP step) so password managers always have a
  // proper username/current-password target and never fill the saved password
  // into the one-time-code field. See web.dev "Sign-in form best practices".
  return (
    <AuthShell>
      <form onSubmit={challenge ? complete : start} className="space-y-4">
        <div className={challenge ? 'sr-only' : 'space-y-4'} aria-hidden={challenge ? true : undefined}>
          <Field label="Email">
            <Input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              autoComplete="username"
              required={!challenge}
              autoFocus={!challenge}
              tabIndex={challenge ? -1 : undefined}
              readOnly={!!challenge}
            />
          </Field>
          <Field label="Password">
            <Input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              autoComplete="current-password"
              required={!challenge}
              tabIndex={challenge ? -1 : undefined}
              readOnly={!!challenge}
            />
          </Field>
        </div>

        {!challenge ? (
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Checking…' : 'Continue'}
          </Button>
        ) : (
          <>
            {!challenge.totpEnrolled && (
              <div className="rounded-lg border bg-muted/40 p-4 text-center">
                {!challenge.enrollment ? (
                  <>
                    <p className="mb-3 text-sm text-muted-foreground">
                      Set up an authenticator app to secure your account.
                    </p>
                    <Button type="button" variant="outline" onClick={enroll} disabled={busy}>
                      Set up authenticator
                    </Button>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <div className="rounded-lg bg-white p-3">
                      <QRCodeSVG value={challenge.enrollment.totpUri} size={148} />
                    </div>
                    <code className="break-all rounded bg-muted px-2 py-1 text-xs">{challenge.enrollment.secretDisplay}</code>
                  </div>
                )}
              </div>
            )}
            <Field label="Authenticator code">
              <Input
                ref={codeRef}
                id="totp"
                name="totp"
                defaultValue=""
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                placeholder="123456"
                required
                autoCorrect="off"
                spellCheck={false}
                aria-label="Authenticator code"
              />
            </Field>
            <Button type="submit" className="w-full" disabled={busy || (!challenge.totpEnrolled && !challenge.enrollment)}>
              {busy ? 'Verifying…' : 'Sign in'}
            </Button>
            <button
              type="button"
              className="w-full text-center text-xs text-muted-foreground hover:text-foreground"
              onClick={() => {
                setChallenge(null);
                setError('');
              }}
            >
              Start again
            </button>
          </>
        )}
      </form>
      {error && <p className="mt-4 text-center text-sm text-destructive">{error}</p>}
    </AuthShell>
  );
}

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ShieldCheck className="size-6" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">ViHi Console</h1>
          <p className="text-sm text-muted-foreground">Trust &amp; safety administration</p>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-sm">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
