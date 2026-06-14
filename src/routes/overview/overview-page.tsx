import { useNavigate } from 'react-router-dom';
import { Ban, BadgeCheck, FileVideo, LineChart, RefreshCw, UserPlus, Users, Workflow } from 'lucide-react';
import {
  useContentDistribution,
  useGigDistribution,
  useOverview,
  useVerificationDistribution,
} from './queries';
import { formatNumber } from '@/lib/format';
import { PageHeader } from '@/components/data/page-header';
import { StatCard } from '@/components/data/stat-card';
import { DonutChart } from '@/components/charts/donut';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function OverviewPage() {
  const navigate = useNavigate();
  const { data, isLoading, refetch, isFetching } = useOverview();
  const gigs = useGigDistribution();
  const content = useContentDistribution();
  const verification = useVerificationDistribution();
  const o = data?.overview;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Platform health at a glance"
        actions={
          <Button
            variant="outline"
            onClick={() => {
              refetch();
              gigs.refetch();
              content.refetch();
              verification.refetch();
            }}
            disabled={isFetching}
          >
            <RefreshCw className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total users" value={formatNumber(o?.totalUsers)} icon={Users} loading={isLoading} onClick={() => navigate('/users')} />
        <StatCard label="New users · 24h" value={formatNumber(o?.newUsers24h)} icon={UserPlus} accent="success" loading={isLoading} />
        <StatCard label="Banned users" value={formatNumber(o?.bannedUsers)} icon={Ban} accent="destructive" loading={isLoading} onClick={() => navigate('/users?banned=true')} />
        <StatCard label="Content · 24h" value={formatNumber(o?.contentPosts24h)} icon={FileVideo} loading={isLoading} onClick={() => navigate('/content')} />
        <StatCard label="Gigs · 24h" value={formatNumber(o?.gigPosts24h)} icon={Workflow} loading={isLoading} onClick={() => navigate('/gigs')} />
        <StatCard
          label="Pending verification"
          value={formatNumber(o?.pendingVerificationAttempts)}
          icon={BadgeCheck}
          accent="warning"
          loading={isLoading}
          onClick={() => navigate('/verification?status=VERIFICATION_STATUS_PENDING')}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard title="Verification attempts">
          <DonutChart data={verification.data ?? []} loading={verification.isLoading} unit="attempts" />
        </ChartCard>
        <ChartCard title="Content moderation">
          <DonutChart data={content.data ?? []} loading={content.isLoading} unit="items" />
        </ChartCard>
        <ChartCard title="Gigs by status">
          <DonutChart data={gigs.data ?? []} loading={gigs.isLoading} unit="gigs" />
        </ChartCard>
      </div>

      <Card>
        <CardContent className="flex items-center gap-3 p-4 text-sm text-muted-foreground">
          <LineChart className="size-4 shrink-0" />
          Historical trend charts appear here once the time-series metrics endpoint is collecting data.
        </CardContent>
      </Card>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
