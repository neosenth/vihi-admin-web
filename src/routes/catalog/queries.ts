import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { rpc, type PageInfo } from '@/lib/rpc';
import type { AdminServiceCategory, MutationReason } from '@/lib/types';

const SVC = '/admin.v1.AdminCatalogService';

function mkReason(reason: string, code = 'catalog_management'): MutationReason {
  return { reasonCode: code, reason };
}

/** Editable category fields sent on upsert (categoryId omitted = create). */
export type CategoryInput = {
  categoryId?: string;
  parentId?: string;
  slug: string;
  name: string;
  sortOrder: number;
  active: boolean;
};

export function useServiceCategories() {
  return useQuery({
    queryKey: ['serviceCategories'],
    queryFn: () =>
      rpc<{ categories: AdminServiceCategory[]; pagination?: PageInfo }>(`${SVC}/ListServiceCategories`, {
        activeOnly: false,
      }),
  });
}

export function useCategoryActions() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ['serviceCategories'] });

  const upsert = useMutation({
    mutationFn: (v: { category: CategoryInput; reason: string }) =>
      rpc<{ category: AdminServiceCategory }>(`${SVC}/UpsertServiceCategory`, {
        category: {
          categoryId: v.category.categoryId || undefined,
          parentId: v.category.parentId || undefined,
          slug: v.category.slug,
          name: v.category.name,
          sortOrder: v.category.sortOrder,
          active: v.category.active,
        },
        reason: mkReason(v.reason),
      }),
    onSuccess: invalidate,
  });

  const deactivate = useMutation({
    mutationFn: (v: { categoryId: string; reason: string }) =>
      rpc<{ category: AdminServiceCategory }>(`${SVC}/DeactivateCategory`, {
        categoryId: v.categoryId,
        reason: mkReason(v.reason),
      }),
    onSuccess: invalidate,
  });

  return { upsert, deactivate };
}
