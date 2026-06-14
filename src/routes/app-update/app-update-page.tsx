import * as React from 'react';
import { RefreshCw, Smartphone } from 'lucide-react';
import { useAppUpdatePolicies, useUpdateAppPolicy } from './queries';
import type { AppUpdatePolicy } from '@/lib/types';
import { useAuth } from '@/lib/auth';
import { formatDate, toNum } from '@/lib/format';
import { PageHeader } from '@/components/data/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/sonner';

const PLATFORMS: { id: string; label: string }[] = [
  { id: 'ios', label: 'iOS' },
  { id: 'android', label: 'Android' },
];

export function AppUpdatePage() {
  const { can } = useAuth();
  const manage = can('appUpdate.manage');
  const { data, isLoading, isFetching, refetch } = useAppUpdatePolicies();

  const policies = React.useMemo(() => {
    const byPlatform = new Map((data?.policies ?? []).map((p) => [p.platform, p]));
    return PLATFORMS.map((pf) => ({
      platform: pf,
      policy: byPlatform.get(pf.id) ?? ({ platform: pf.id } as AppUpdatePolicy),
    }));
  }, [data]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="App Update"
        description="Control minimum and recommended client builds per platform"
        actions={
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </Button>
        }
      />

      <div className="rounded-lg border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">Min supported build</span> hard-blocks clients below it from using the
        app. <span className="font-medium text-foreground">Latest build</span> is an optional nudge prompting users to update.{' '}
        <span className="font-medium text-foreground">Force update</span> blocks all clients on the platform until they upgrade.
      </div>

      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {policies.map(({ platform, policy }) => (
            <PolicyCard key={platform.id} platformId={platform.id} label={platform.label} policy={policy} disabled={!manage} />
          ))}
        </div>
      )}
    </div>
  );
}

function PolicyCard({
  platformId,
  label,
  policy,
  disabled,
}: {
  platformId: string;
  label: string;
  policy: AppUpdatePolicy;
  disabled: boolean;
}) {
  const update = useUpdateAppPolicy();
  const [minBuild, setMinBuild] = React.useState(String(toNum(policy.minBuild)));
  const [latestBuild, setLatestBuild] = React.useState(String(toNum(policy.latestBuild)));
  const [forceUpdate, setForceUpdate] = React.useState(!!policy.forceUpdate);

  // Re-sync local form when the underlying policy changes (e.g. after refetch).
  React.useEffect(() => {
    setMinBuild(String(toNum(policy.minBuild)));
    setLatestBuild(String(toNum(policy.latestBuild)));
    setForceUpdate(!!policy.forceUpdate);
  }, [policy.minBuild, policy.latestBuild, policy.forceUpdate]);

  async function handleSave() {
    try {
      await update.mutateAsync({
        platform: platformId,
        minBuild,
        latestBuild,
        forceUpdate,
        reason: `Updated ${label} app update policy`,
      });
      toast.success(`${label} policy saved`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save policy');
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Smartphone className="size-4 text-muted-foreground" />
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`${platformId}-min`}>Min supported build</Label>
            <Input
              id={`${platformId}-min`}
              type="number"
              inputMode="numeric"
              min={0}
              value={minBuild}
              onChange={(e) => setMinBuild(e.target.value)}
              disabled={disabled}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${platformId}-latest`}>Latest build</Label>
            <Input
              id={`${platformId}-latest`}
              type="number"
              inputMode="numeric"
              min={0}
              value={latestBuild}
              onChange={(e) => setLatestBuild(e.target.value)}
              disabled={disabled}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-lg border px-3 py-2.5">
          <div className="space-y-0.5">
            <Label htmlFor={`${platformId}-force`}>Force update</Label>
            <p className="text-xs text-muted-foreground">Block all {label} clients until they upgrade.</p>
          </div>
          <Switch
            id={`${platformId}-force`}
            checked={forceUpdate}
            onCheckedChange={setForceUpdate}
            disabled={disabled}
          />
        </div>

        {policy.updatedAt || policy.updatedBy ? (
          <p className="text-xs text-muted-foreground">
            Last updated {formatDate(policy.updatedAt)}
            {policy.updatedBy ? ` by ${policy.updatedBy}` : ''}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">No policy set yet.</p>
        )}

        {!disabled && (
          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={update.isPending}>
              {update.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
