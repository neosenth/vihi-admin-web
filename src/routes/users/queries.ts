import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pagination, rpc, type PageInfo } from '@/lib/rpc';
import type { AdminUserDetail, InternalUser, MutationReason } from '@/lib/types';

export type UserListParams = { query: string; role: string; banned: string; page: number; pageSize: number };

function mkReason(reason: string, code = 'manual_review'): MutationReason {
  return { reasonCode: code, reason };
}

export function useUsers(p: UserListParams) {
  return useQuery({
    queryKey: ['users', p],
    placeholderData: keepPreviousData,
    queryFn: () =>
      rpc<{ users: InternalUser[]; pagination?: PageInfo }>('/admin.v1.AdminUserService/ListUsers', {
        query: p.query || undefined,
        role: p.role || undefined,
        banned: p.banned === 'true' ? true : p.banned === 'false' ? false : undefined,
        pagination: pagination(p.page, p.pageSize),
      }),
  });
}

export function useUserDetail(userId?: string) {
  return useQuery({
    enabled: !!userId,
    queryKey: ['user', userId],
    queryFn: () => rpc<{ detail: AdminUserDetail }>('/admin.v1.AdminUserService/GetUserDetail', { userId }),
  });
}

export function useUserActions(userId?: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['users'] });
    if (userId) qc.invalidateQueries({ queryKey: ['user', userId] });
  };

  const ban = useMutation({
    mutationFn: (v: { userId: string; reason: string }) =>
      rpc('/admin.v1.AdminUserService/BanUser', { userId: v.userId, reason: v.reason, mutationReason: mkReason(v.reason) }),
    onSuccess: invalidate,
  });

  const unban = useMutation({
    mutationFn: (v: { userId: string; reason: string }) =>
      rpc('/admin.v1.AdminUserService/UnbanUser', { userId: v.userId, mutationReason: mkReason(v.reason) }),
    onSuccess: invalidate,
  });

  const revokeSessions = useMutation({
    mutationFn: (v: { userId: string; reason: string }) =>
      rpc<{ revokedCount: string | number }>('/admin.v1.AdminUserService/RevokeUserSessions', {
        userId: v.userId,
        mutationReason: mkReason(v.reason),
      }),
    onSuccess: invalidate,
  });

  const revealContact = useMutation({
    mutationFn: (v: { userId: string; reason: string }) =>
      rpc<{ email: string; phone: string }>('/admin.v1.AdminUserService/RevealUserContact', {
        userId: v.userId,
        mutationReason: mkReason(v.reason),
      }),
  });

  return { ban, unban, revokeSessions, revealContact };
}
