import { Filter, RefreshCw, Smartphone, TrendingUp, UserCheck } from 'lucide-react';
import { useGuestFunnel } from './queries';
import { formatNumber } from '@/lib/format';
import { PageHeader } from '@/components/data/page-header';
import { StatCard } from '@/components/data/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { GuestFunnelStage, Int64 } from '@/lib/types';

// Canonical funnel order + friendly labels. Stages the backend returns that are
// not listed here are appended in their returned order (descending by devices).
const STAGE_LABELS: [string, string][] = [
  ['guest_enter', 'Entered as guest'],
  ['guest_view_catalog', 'Browsed catalog'],
  ['guest_view_take', 'Watched a Take'],
  ['guest_hit_wall', 'Hit the login wall'],
  ['guest_signup', 'Signed up'],
];

const num = (v?: Int64): number => (v == null ? 0 : typeof v === 'number' ? v : Number(v) || 0);

function orderStages(stages: GuestFunnelStage[]): { stage: GuestFunnelStage; label: string }[] {
  const byName = new Map(stages.map((s) => [s.eventName, s]));
  const ordered: { stage: GuestFunnelStage; label: string }[] = [];
  for (const [name, label] of STAGE_LABELS) {
    const stage = byName.get(name);
    if (stage) {
      ordered.push({ stage, label });
      byName.delete(name);
    }
  }
  for (const stage of byName.values()) {
    ordered.push({ stage, label: stage.eventName });
  }
  return ordered;
}

export function GuestFunnelPage() {
  const { data, isLoading, refetch, isFetching } = useGuestFunnel();
  const funnel = data?.funnel;
  const total = num(funnel?.totalDevices);
  const converted = num(funnel?.convertedDevices);
  const conversionRate = total > 0 ? ((converted / total) * 100).toFixed(1) + '%' : '—';
  const stages = orderStages(funnel?.stages ?? []);
  const peak = stages.reduce((m, s) => Math.max(m, num(s.stage.uniqueDevices)), 0);

  const from = num(funnel?.windowFromUnix);
  const to = num(funnel?.windowToUnix);
  const windowLabel =
    from > 0 && to > 0
      ? `${new Date(from * 1000).toLocaleDateString()} – ${new Date(to * 1000).toLocaleDateString()}`
      : 'Last 7 days';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Guest funnel"
        description={`Anonymous browse → signup conversion · ${windowLabel}`}
        actions={
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Guest devices" value={formatNumber(total)} icon={Smartphone} loading={isLoading} />
        <StatCard label="Converted to account" value={formatNumber(converted)} icon={UserCheck} accent="success" loading={isLoading} />
        <StatCard label="Conversion rate" value={conversionRate} icon={TrendingUp} accent="warning" loading={isLoading} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Funnel stages</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : stages.length === 0 ? (
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Filter className="size-4 shrink-0" />
              No guest funnel events recorded in this window yet.
            </div>
          ) : (
            <ul className="space-y-3">
              {stages.map(({ stage, label }) => {
                const devices = num(stage.uniqueDevices);
                const events = num(stage.eventCount);
                const width = peak > 0 ? Math.max(2, (devices / peak) * 100) : 0;
                const share = total > 0 ? ((devices / total) * 100).toFixed(0) + '%' : '—';
                return (
                  <li key={stage.eventName} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium">{label}</span>
                      <span className="text-muted-foreground">
                        {formatNumber(devices)} devices · {formatNumber(events)} events · {share}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${width}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
