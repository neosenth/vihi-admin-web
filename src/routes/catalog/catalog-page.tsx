import * as React from 'react';
import { CornerDownRight, FolderTree, ImageOff, LayoutGrid, Pencil, Plus, PowerOff, RefreshCw } from 'lucide-react';
import { useCategoryActions, useServiceCategories, type CategoryInput } from './queries';
import { CategoryDialog } from './category-dialog';
import { CatalogItemsDialog } from './catalog-items-dialog';
import { PreviewableImage } from './image-preview';
import type { AdminServiceCategory } from '@/lib/types';
import { useAuth } from '@/lib/auth';
import { formatNumber, toNum } from '@/lib/format';
import { PageHeader } from '@/components/data/page-header';
import { EmptyState } from '@/components/data/empty-state';
import { ConfirmDialog } from '@/components/data/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/sonner';

type TreeNode = AdminServiceCategory & { children: AdminServiceCategory[] };

/** Group categories into a one-level parent→children tree, sorted by sortOrder then name. */
function buildTree(categories: AdminServiceCategory[]): TreeNode[] {
  const byParent = new Map<string, AdminServiceCategory[]>();
  const known = new Set(categories.map((c) => c.categoryId));
  for (const c of categories) {
    // Treat categories whose parent isn't in the list as roots (defensive).
    const key = c.parentId && known.has(c.parentId) ? c.parentId : '';
    byParent.set(key, [...(byParent.get(key) ?? []), c]);
  }
  const sort = (a: AdminServiceCategory, b: AdminServiceCategory) =>
    toNum(a.sortOrder) - toNum(b.sortOrder) || (a.name || '').localeCompare(b.name || '');
  return (byParent.get('') ?? []).sort(sort).map((root) => ({
    ...root,
    children: (byParent.get(root.categoryId) ?? []).sort(sort),
  }));
}

export function CatalogPage() {
  const { can } = useAuth();
  const manage = can('catalog.manage');
  const { data, isLoading, isFetching, refetch } = useServiceCategories();
  const actions = useCategoryActions();

  const categories = data?.categories ?? [];
  const tree = React.useMemo(() => buildTree(categories), [categories]);
  // Only top-level categories may serve as a parent (one level of nesting).
  const parentOptions = React.useMemo(() => categories.filter((c) => !c.parentId), [categories]);

  const [editing, setEditing] = React.useState<AdminServiceCategory | null | undefined>(undefined);
  const [deactivating, setDeactivating] = React.useState<AdminServiceCategory | null>(null);
  // The subcategory whose standardized catalog items are being managed.
  const [managingItems, setManagingItems] = React.useState<AdminServiceCategory | null>(null);
  const subcategories = React.useMemo(() => categories.filter((c) => c.parentId), [categories]);

  // undefined = closed; null = create; object = edit.
  const dialogOpen = editing !== undefined;

  async function handleSubmit(input: CategoryInput, reason: string) {
    await actions.upsert.mutateAsync({ category: input, reason });
    toast.success(input.categoryId ? 'Category updated' : 'Category created');
  }

  async function handleDeactivate(reason: string) {
    if (!deactivating) return;
    await actions.deactivate.mutateAsync({ categoryId: deactivating.categoryId, reason });
    toast.success('Category deactivated');
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Catalog"
        description={`${formatNumber(categories.length)} categor${categories.length === 1 ? 'y' : 'ies'}`}
        actions={
          <>
            <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={isFetching ? 'animate-spin' : ''} />
              Refresh
            </Button>
            {manage && (
              <Button onClick={() => setEditing(null)}>
                <Plus />
                New category
              </Button>
            )}
          </>
        }
      />

      <div className="overflow-hidden rounded-xl border bg-card">
        {isLoading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : tree.length === 0 ? (
          <EmptyState
            icon={FolderTree}
            title="No categories yet"
            description="Create the first service category to start building the catalog."
            action={manage ? <Button onClick={() => setEditing(null)}><Plus /> New category</Button> : undefined}
          />
        ) : (
          <ul className="divide-y">
            {tree.map((node) => (
              <li key={node.categoryId}>
                <CategoryRow category={node} manage={manage} onEdit={setEditing} onDeactivate={setDeactivating} />
                {node.children.length > 0 && (
                  <ul className="divide-y border-t bg-muted/20">
                    {node.children.map((child) => (
                      <li key={child.categoryId}>
                        <CategoryRow
                          category={child}
                          nested
                          manage={manage}
                          onEdit={setEditing}
                          onDeactivate={setDeactivating}
                          onManageItems={setManagingItems}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {manage && (
        <CategoryDialog
          open={dialogOpen}
          onOpenChange={(o) => !o && setEditing(undefined)}
          category={editing ?? undefined}
          parents={parentOptions.filter((p) => p.categoryId !== editing?.categoryId)}
          onSubmit={handleSubmit}
        />
      )}

      <CatalogItemsDialog
        open={managingItems !== null}
        onOpenChange={(o) => !o && setManagingItems(null)}
        subcategory={managingItems}
        allSubcategories={subcategories}
      />

      <ConfirmDialog
        open={deactivating !== null}
        onOpenChange={(o) => !o && setDeactivating(null)}
        title="Deactivate category"
        description={
          deactivating
            ? `Deactivate “${deactivating.name}”? It will be hidden from the catalog but not deleted.`
            : ''
        }
        confirmLabel="Deactivate"
        destructive
        requireReason
        onConfirm={handleDeactivate}
      />
    </div>
  );
}

function CategoryRow({
  category,
  nested,
  manage,
  onEdit,
  onDeactivate,
  onManageItems,
}: {
  category: AdminServiceCategory;
  nested?: boolean;
  manage: boolean;
  onEdit: (c: AdminServiceCategory) => void;
  onDeactivate: (c: AdminServiceCategory) => void;
  /** Present on subcategory rows: open the standardized catalog-items manager. */
  onManageItems?: (c: AdminServiceCategory) => void;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      {nested && <CornerDownRight className="size-4 shrink-0 text-muted-foreground" />}
      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md border bg-muted">
        {category.imageUrl ? (
          <PreviewableImage src={category.imageUrl} className="h-full w-full object-cover" title={category.name} />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <ImageOff className="size-4" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium">{category.name}</span>
          {category.active ? (
            <Badge tone="success" dot>active</Badge>
          ) : (
            <Badge tone="muted" dot>inactive</Badge>
          )}
        </div>
        <div className="truncate text-xs text-muted-foreground">
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono">{category.slug}</code>
          <span className="ml-2">sort {toNum(category.sortOrder)}</span>
        </div>
      </div>
      {manage && (
        <div className="flex shrink-0 items-center gap-1">
          {nested && onManageItems && (
            <Button variant="ghost" size="icon-sm" onClick={() => onManageItems(category)} title="Manage catalog items">
              <LayoutGrid />
              <span className="sr-only">Manage catalog items</span>
            </Button>
          )}
          <Button variant="ghost" size="icon-sm" onClick={() => onEdit(category)} title="Edit">
            <Pencil />
            <span className="sr-only">Edit</span>
          </Button>
          {category.active && (
            <Button variant="ghost" size="icon-sm" onClick={() => onDeactivate(category)} title="Deactivate">
              <PowerOff />
              <span className="sr-only">Deactivate</span>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
