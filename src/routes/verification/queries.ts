import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pagination, rpc, type PageInfo } from '@/lib/rpc';
import type {
  AdminUserDetail,
  AdminUserIdentity,
  MutationReason,
  UserVerificationSummary,
  VerificationAttempt,
  VerificationAttemptDetail,
} from '@/lib/types';

export type AttemptListParams = {
  userId: string;
  type: string;
  status: string;
  page: number;
  pageSize: number;
};

function mkReason(reason: string, code = 'manual_review'): MutationReason {
  return { reasonCode: code, reason };
}

export function useVerificationAttempts(p: AttemptListParams) {
  return useQuery({
    queryKey: ['verification', p],
    placeholderData: keepPreviousData,
    queryFn: () =>
      rpc<{ attempts: VerificationAttempt[]; pagination?: PageInfo; users?: AdminUserIdentity[] }>(
        '/admin.v1.AdminVerificationService/ListVerificationAttempts',
        {
          userId: p.userId || undefined,
          verificationType: p.type || undefined,
          status: p.status || undefined,
          pagination: pagination(p.page, p.pageSize),
        },
      ),
  });
}

/** Per-user verification: summary comes from the user detail; attempts from the list filtered by user. */
export function useUserVerification(userId?: string) {
  const detail = useQuery({
    enabled: !!userId,
    queryKey: ['user', userId],
    queryFn: () => rpc<{ detail: AdminUserDetail }>('/admin.v1.AdminUserService/GetUserDetail', { userId }),
  });
  const attempts = useQuery({
    enabled: !!userId,
    queryKey: ['verification', { userId, page: 1, pageSize: 50, type: '', status: '' }],
    queryFn: () =>
      rpc<{ attempts: VerificationAttempt[] }>('/admin.v1.AdminVerificationService/ListVerificationAttempts', {
        userId,
        pagination: pagination(1, 50),
      }),
  });

  // Fall back to deriving a minimal summary from attempts if the backend detail
  // doesn't yet populate verification_summary.
  const summary: UserVerificationSummary | undefined =
    detail.data?.detail?.verificationSummary ?? deriveSummary(userId, attempts.data?.attempts);

  return {
    summary,
    attempts: attempts.data?.attempts ?? [],
    isLoading: detail.isLoading || attempts.isLoading,
  };
}

function deriveSummary(userId?: string, attempts?: VerificationAttempt[]): UserVerificationSummary | undefined {
  if (!userId || !attempts?.length) return undefined;
  const latest = (type: string) =>
    attempts
      .filter((a) => a.verificationType === type)
      .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))[0];
  const selfie = latest('VERIFICATION_TYPE_SELFIE_LIVENESS');
  const gov = latest('VERIFICATION_TYPE_GOVERNMENT_ID');
  return {
    userId,
    selfieStatus: selfie?.status,
    selfieAttemptId: selfie?.id,
    governmentIdStatus: gov?.status,
    governmentIdAttemptId: gov?.id,
    governmentIdType: gov?.governmentIdType,
  };
}

/** Full evidence for a single attempt: captured media, identity docs, raw provider events. */
export function useVerificationAttemptDetail(attemptId?: string) {
  return useQuery({
    enabled: !!attemptId,
    // Presigned artifact URLs expire (~15m); refetch on focus and don't cache stale.
    staleTime: 10 * 60 * 1000,
    queryKey: ['verification-attempt', attemptId],
    queryFn: () =>
      rpc<VerificationAttemptDetail>('/admin.v1.AdminVerificationService/GetVerificationAttempt', {
        attemptId,
      }),
  });
}

export function useRevokeVerification(userId: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['verification'] });
    qc.invalidateQueries({ queryKey: ['user', userId] });
  };

  const revokeSelfie = (reason: string) =>
    rpc('/admin.v1.AdminVerificationService/RevokeVerification', {
      userId,
      verificationType: 'VERIFICATION_TYPE_SELFIE_LIVENESS',
      reason: mkReason(reason),
    });

  const revokeAadhaar = (reason: string) =>
    rpc('/admin.v1.AdminVerificationService/RevokeVerification', {
      userId,
      verificationType: 'VERIFICATION_TYPE_GOVERNMENT_ID',
      governmentIdType: 'GOVERNMENT_ID_TYPE_AADHAAR',
      reason: mkReason(reason),
    });

  // "both" is one atomic, single-audit server call (see overhaul plan §4.3a).
  const revokeAll = (reason: string) =>
    rpc('/admin.v1.AdminVerificationService/RevokeAllVerifications', {
      userId,
      reason: mkReason(reason),
    });

  return useMutation({
    mutationFn: async (v: { target: 'selfie' | 'aadhaar' | 'both'; reason: string }) => {
      if (v.target === 'selfie') return revokeSelfie(v.reason);
      if (v.target === 'aadhaar') return revokeAadhaar(v.reason);
      return revokeAll(v.reason);
    },
    onSuccess: invalidate,
  });
}
