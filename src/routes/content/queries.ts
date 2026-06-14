import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pagination, rpc, type PageInfo } from '@/lib/rpc';
import type { AdminContent, AdminUserIdentity, MutationReason } from '@/lib/types';

export type ContentListParams = {
  query: string;
  contentType: string;
  moderationState: string;
  creator: string;
  page: number;
  pageSize: number;
};

export type ModerationAction = 'Hide' | 'Restore' | 'Tombstone';

function mkReason(reason: string, code = 'manual_review'): MutationReason {
  return { reasonCode: code, reason };
}

export function useContent(p: ContentListParams) {
  return useQuery({
    queryKey: ['content', p],
    placeholderData: keepPreviousData,
    queryFn: () =>
      rpc<{ content: AdminContent[]; pagination?: PageInfo; users?: AdminUserIdentity[] }>('/admin.v1.AdminContentService/ListContent', {
        query: p.query || undefined,
        creatorId: p.creator || undefined,
        contentType: p.contentType || undefined,
        moderationState: p.moderationState || undefined,
        pagination: pagination(p.page, p.pageSize),
      }),
  });
}

export function useContentDetail(contentId?: string) {
  return useQuery({
    enabled: !!contentId,
    queryKey: ['content-item', contentId],
    queryFn: () => rpc<{ content: AdminContent }>('/admin.v1.AdminContentService/GetContentDetail', { contentId }),
  });
}

export function useContentActions(contentId?: string) {
  const qc = useQueryClient();
  const moderate = useMutation({
    mutationFn: (v: { contentId: string; action: ModerationAction; reason: string }) =>
      rpc<{ content: AdminContent }>(`/admin.v1.AdminContentService/${v.action}Content`, {
        contentId: v.contentId,
        reason: mkReason(v.reason),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['content'] });
      if (contentId) qc.invalidateQueries({ queryKey: ['content-item', contentId] });
    },
  });
  return { moderate };
}
