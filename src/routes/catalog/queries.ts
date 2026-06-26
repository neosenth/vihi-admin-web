import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { rpc, uploadMultipart, type PageInfo } from '@/lib/rpc';
import type { AdminHomeBanner, AdminServedArea, AdminServiceCategory, CatalogItem, MutationReason } from '@/lib/types';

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

// ---- Standardized catalog items (package-types + combos) -------------------

export function useCatalogItems(subcategoryId?: string) {
  return useQuery({
    enabled: !!subcategoryId,
    queryKey: ['catalogItems', subcategoryId],
    queryFn: () =>
      rpc<{ items?: CatalogItem[] }>(`${SVC}/ListCatalogItems`, { subcategoryId }),
  });
}

export function useCatalogItemActions(subcategoryId?: string) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ['catalogItems', subcategoryId] });

  const upsert = useMutation({
    mutationFn: (v: { item: CatalogItem; reason: string }) =>
      rpc<{ item: CatalogItem }>(`${SVC}/UpsertCatalogItem`, {
        item: v.item,
        reason: mkReason(v.reason),
      }),
    onSuccess: invalidate,
  });

  const deactivate = useMutation({
    mutationFn: (v: { id: string; reason: string }) =>
      rpc<{ item: CatalogItem }>(`${SVC}/DeactivateCatalogItem`, {
        id: v.id,
        reason: mkReason(v.reason),
      }),
    onSuccess: invalidate,
  });

  return { upsert, deactivate };
}

// ---- Curated image upload (same-origin proxy → R2) ------------------------

/**
 * Uploads an already-cropped curated image and returns the canonical CDN URL to
 * persist. The (cropped) blob is POSTed to the admin-service same-origin upload
 * proxy, which runs the R2 presigned-PUT flow server-side (Initiate → PUT →
 * Confirm). The browser never PUTs cross-origin to R2 — that fails CORS from the
 * internal console origin. `purpose` is "category" | "banner" | "city".
 */
export async function uploadCatalogImage(
  blob: Blob,
  purpose: 'category' | 'banner' | 'city',
  filename = 'image.jpg',
): Promise<string> {
  const form = new FormData();
  form.append('purpose', purpose);
  form.append('file', blob, filename);
  const res = await uploadMultipart<{ imageUrl: string }>('/catalog-media/upload', form);
  return res.imageUrl;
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

// ---- Served areas / serviceable cities (CMS) ------------------------------

/** Editable served-area fields sent on upsert (id omitted = create). */
export type ServedAreaInput = {
  id?: string;
  city: string;
  displayName?: string;
  imageUrl?: string;
  tagline?: string;
  centerLat: number;
  centerLng: number;
  radiusKm: number;
  sortOrder: number;
  active: boolean;
};

export function useServedAreas() {
  return useQuery({
    queryKey: ['servedAreas'],
    queryFn: () => rpc<{ areas: AdminServedArea[] }>(`${SVC}/ListServedAreas`, {}),
  });
}

export function useServedAreaActions() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ['servedAreas'] });

  const upsert = useMutation({
    mutationFn: (v: { area: ServedAreaInput; reason: string }) =>
      rpc<{ area: AdminServedArea }>(`${SVC}/UpsertServedArea`, {
        area: {
          id: v.area.id || undefined,
          city: v.area.city,
          displayName: v.area.displayName || undefined,
          imageUrl: v.area.imageUrl || undefined,
          tagline: v.area.tagline || undefined,
          centerLat: v.area.centerLat,
          centerLng: v.area.centerLng,
          radiusKm: v.area.radiusKm,
          sortOrder: v.area.sortOrder,
          active: v.area.active,
        },
        reason: mkReason(v.reason, 'served_area_management'),
      }),
    onSuccess: invalidate,
  });

  const deactivate = useMutation({
    mutationFn: (v: { id: string; reason: string }) =>
      rpc<{ area: AdminServedArea }>(`${SVC}/DeactivateServedArea`, {
        id: v.id,
        reason: mkReason(v.reason, 'served_area_management'),
      }),
    onSuccess: invalidate,
  });

  return { upsert, deactivate };
}
