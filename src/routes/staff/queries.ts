import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pagination, rpc, type PageInfo } from '@/lib/rpc';
import type { AdminRole, MutationReason, Staff } from '@/lib/types';

function mkReason(reason: string): MutationReason {
  return { reasonCode: 'staff_admin', reason };
}

export function useStaff() {
  return useQuery({
    queryKey: ['staff'],
    queryFn: () =>
      rpc<{ staff: Staff[]; pagination?: PageInfo }>('/admin.v1.AdminStaffService/ListStaff', {
        pagination: pagination(1, 100),
      }),
  });
}

export function useStaffActions() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ['staff'] });

  const create = useMutation({
    mutationFn: (v: { email: string; displayName: string; role: AdminRole | string; reason: string }) =>
      rpc<{ staff: Staff; temporaryPassword: string }>('/admin.v1.AdminStaffService/CreateStaffAccount', {
        email: v.email,
        displayName: v.displayName,
        role: v.role,
        reason: mkReason(v.reason),
      }),
    onSuccess: invalidate,
  });

  const updateRole = useMutation({
    mutationFn: (v: { staffMemberId: string; role: AdminRole | string; reason: string }) =>
      rpc<{ staff: Staff }>('/admin.v1.AdminStaffService/UpdateStaffRole', {
        staffMemberId: v.staffMemberId,
        role: v.role,
        reason: mkReason(v.reason),
      }),
    onSuccess: invalidate,
  });

  const suspend = useMutation({
    mutationFn: (v: { staffMemberId: string; reason: string }) =>
      rpc<{ staff: Staff }>('/admin.v1.AdminStaffService/SuspendStaff', {
        staffMemberId: v.staffMemberId,
        reason: mkReason(v.reason),
      }),
    onSuccess: invalidate,
  });

  const reinstate = useMutation({
    mutationFn: (v: { staffMemberId: string; reason: string }) =>
      rpc<{ staff: Staff }>('/admin.v1.AdminStaffService/ReinstateStaff', {
        staffMemberId: v.staffMemberId,
        reason: mkReason(v.reason),
      }),
    onSuccess: invalidate,
  });

  const revoke = useMutation({
    mutationFn: (v: { staffMemberId: string; reason: string }) =>
      rpc<{ staff: Staff }>('/admin.v1.AdminStaffService/RevokeStaffAccess', {
        staffMemberId: v.staffMemberId,
        reason: mkReason(v.reason),
      }),
    onSuccess: invalidate,
  });

  const resetPassword = useMutation({
    mutationFn: (v: { staffMemberId: string; reason: string }) =>
      rpc<{ staff: Staff; temporaryPassword: string }>('/admin.v1.AdminStaffService/ResetStaffPassword', {
        staffMemberId: v.staffMemberId,
        reason: mkReason(v.reason),
      }),
    onSuccess: invalidate,
  });

  const resetTotp = useMutation({
    mutationFn: (v: { staffMemberId: string; reason: string }) =>
      rpc<{ staff: Staff }>('/admin.v1.AdminStaffService/ResetStaffTotp', {
        staffMemberId: v.staffMemberId,
        reason: mkReason(v.reason),
      }),
    onSuccess: invalidate,
  });

  return { create, updateRole, suspend, reinstate, revoke, resetPassword, resetTotp };
}
