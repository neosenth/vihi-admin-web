import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { rpc } from '@/lib/rpc';
import type { AppUpdatePolicy, MutationReason } from '@/lib/types';

function mkReason(reason: string): MutationReason {
  return { reasonCode: 'app_policy', reason };
}

export function useAppUpdatePolicies() {
  return useQuery({
    queryKey: ['app-update'],
    queryFn: () => rpc<{ policies: AppUpdatePolicy[] }>('/admin.v1.AdminAppUpdateService/ListAppUpdatePolicies', {}),
  });
}

export function useUpdateAppPolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: {
      platform: string;
      minBuild: string;
      latestBuild: string;
      forceUpdate: boolean;
      reason: string;
    }) =>
      rpc<{ policy: AppUpdatePolicy }>('/admin.v1.AdminAppUpdateService/UpdateAppUpdatePolicy', {
        policy: {
          platform: v.platform,
          minBuild: String(v.minBuild || '0'),
          latestBuild: String(v.latestBuild || '0'),
          forceUpdate: v.forceUpdate,
        },
        reason: mkReason(v.reason),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['app-update'] }),
  });
}
