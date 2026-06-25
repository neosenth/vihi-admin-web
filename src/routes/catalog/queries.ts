import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { rpc, type PageInfo } from '@/lib/rpc';
import type { AdminHomeBanner, AdminServiceCategory, MutationReason } from '@/lib/types';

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
  icon?: string;
  /** Send only when newly uploaded; empty preserves the curated image. */
  imageUrl?: string;
  tagline?: string;
  bookingStyle?: string;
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
          icon: v.category.icon || undefined,
          imageUrl: v.category.imageUrl || undefined,
          tagline: v.category.tagline || undefined,
          bookingStyle: v.category.bookingStyle || undefined,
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

// ---- Curated image upload (presigned PUT to R2) ---------------------------

type InitiateUploadResp = {
  uploadUrl: string;
  headers?: Record<string, string>;
  uploadId: string;
  expiresAt?: number;
};

/**
 * Uploads a curated image and returns the canonical CDN URL to persist.
 * Three steps: Initiate (presign) → raw PUT straight to R2 → Confirm (verify +
 * CDN URL). The binary PUT goes directly to R2, NOT through the JSON `rpc()`
 * helper. `purpose` is "category" | "banner".
 */
export async function uploadCatalogImage(file: File, purpose: 'category' | 'banner'): Promise<string> {
  const init = await rpc<InitiateUploadResp>(`${SVC}/InitiateCatalogMediaUpload`, {
    filename: file.name,
    contentType: file.type,
    fileSize: file.size,
    purpose,
    reason: mkReason(`upload ${purpose} image`),
  });
  const putResp = await fetch(init.uploadUrl, {
    method: 'PUT',
    headers: { ...(init.headers ?? {}), 'Content-Type': file.type },
    body: file,
  });
  if (!putResp.ok) {
    throw new Error(`Image upload failed (${putResp.status})`);
  }
  const confirm = await rpc<{ imageUrl: string }>(`${SVC}/ConfirmCatalogMediaUpload`, {
    uploadId: init.uploadId,
  });
  return confirm.imageUrl;
}

// ---- Home banners (CMS) ---------------------------------------------------

/** Editable banner fields sent on upsert (bannerId omitted = create). */
export type BannerInput = {
  bannerId?: string;
  placement: string;
  title?: string;
  subtitle?: string;
  badge?: string;
  imageUrl?: string;
  ctaLabel?: string;
  ctaDeeplink?: string;
  priceHint?: string;
  sortOrder: number;
  active: boolean;
  startsAt?: number;
  endsAt?: number;
};

export function useHomeBanners() {
  return useQuery({
    queryKey: ['homeBanners'],
    queryFn: () => rpc<{ banners: AdminHomeBanner[] }>(`${SVC}/ListHomeBanners`, {}),
  });
}

export function useBannerActions() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ['homeBanners'] });

  const upsert = useMutation({
    mutationFn: (v: { banner: BannerInput; reason: string }) =>
      rpc<{ banner: AdminHomeBanner }>(`${SVC}/UpsertHomeBanner`, {
        banner: {
          bannerId: v.banner.bannerId || undefined,
          placement: v.banner.placement,
          title: v.banner.title || undefined,
          subtitle: v.banner.subtitle || undefined,
          badge: v.banner.badge || undefined,
          imageUrl: v.banner.imageUrl || undefined,
          ctaLabel: v.banner.ctaLabel || undefined,
          ctaDeeplink: v.banner.ctaDeeplink || undefined,
          priceHint: v.banner.priceHint || undefined,
          sortOrder: v.banner.sortOrder,
          active: v.banner.active,
          startsAt: v.banner.startsAt || undefined,
          endsAt: v.banner.endsAt || undefined,
        },
        reason: mkReason(v.reason, 'home_banner_management'),
      }),
    onSuccess: invalidate,
  });

  const deactivate = useMutation({
    mutationFn: (v: { bannerId: string; reason: string }) =>
      rpc<{ banner: AdminHomeBanner }>(`${SVC}/DeactivateHomeBanner`, {
        bannerId: v.bannerId,
        reason: mkReason(v.reason, 'home_banner_management'),
      }),
    onSuccess: invalidate,
  });

  return { upsert, deactivate };
}
