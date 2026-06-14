import { useQuery } from '@tanstack/react-query';
import { pagination, rpc, totalItems, type PageInfo } from '@/lib/rpc';
import type { PlatformOverview } from '@/lib/types';
import type { Slice } from '@/components/charts/donut';

export function useOverview() {
  return useQuery({
    queryKey: ['overview'],
    queryFn: () => rpc<{ overview: PlatformOverview }>('/admin.v1.AdminMetricsService/GetPlatformOverview', {}),
  });
}

/** Count totalItems for each category by issuing a cheap pageSize:1 list call per category. */
async function distribution(path: string, field: string, categories: [string, string][]): Promise<Slice[]> {
  const results = await Promise.all(
    categories.map(async ([value, name]) => {
      const res = await rpc<{ pagination?: PageInfo }>(path, { [field]: value, pagination: pagination(1, 1) });
      return { name, value: totalItems(res.pagination, 0) };
    }),
  );
  return results.filter((s) => s.value > 0);
}

export function useGigDistribution() {
  return useQuery({
    queryKey: ['dist', 'gigs'],
    staleTime: 60_000,
    queryFn: () =>
      distribution('/admin.v1.AdminGigService/ListGigs', 'status', [
        ['GIG_STATUS_OPEN', 'Open'],
        ['GIG_STATUS_HIRED', 'Hired'],
        ['GIG_STATUS_COMPLETED', 'Completed'],
        ['GIG_STATUS_CANCELLED', 'Cancelled'],
        ['GIG_STATUS_EXPIRED', 'Expired'],
      ]),
  });
}

export function useContentDistribution() {
  return useQuery({
    queryKey: ['dist', 'content'],
    staleTime: 60_000,
    queryFn: () =>
      distribution('/admin.v1.AdminContentService/ListContent', 'moderationState', [
        ['CONTENT_MODERATION_STATE_NONE', 'None'],
        ['CONTENT_MODERATION_STATE_UNDER_REVIEW', 'Under review'],
        ['CONTENT_MODERATION_STATE_HIDDEN', 'Hidden'],
        ['CONTENT_MODERATION_STATE_POLICY_TOMBSTONED', 'Tombstoned'],
        ['CONTENT_MODERATION_STATE_RESTORED', 'Restored'],
      ]),
  });
}

export function useVerificationDistribution() {
  return useQuery({
    queryKey: ['dist', 'verification'],
    staleTime: 60_000,
    queryFn: () =>
      distribution('/admin.v1.AdminVerificationService/ListVerificationAttempts', 'status', [
        ['VERIFICATION_STATUS_VERIFIED', 'Verified'],
        ['VERIFICATION_STATUS_PENDING', 'Pending'],
        ['VERIFICATION_STATUS_PROCESSING', 'Processing'],
        ['VERIFICATION_STATUS_FAILED', 'Failed'],
        ['VERIFICATION_STATUS_EXPIRED', 'Expired'],
        ['VERIFICATION_STATUS_REVOKED', 'Revoked'],
      ]),
  });
}
