import { Toaster as Sonner } from 'sonner';

/** App toaster. Styled with theme tokens so it matches light + dark automatically. */
export function Toaster() {
  return (
    <Sonner
      position="top-right"
      gap={10}
      toastOptions={{
        classNames: {
          toast:
            'group flex items-center gap-3 rounded-lg border border-border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-lg',
          title: 'font-medium',
          description: 'text-muted-foreground',
          actionButton: 'rounded-md bg-primary px-2 py-1 text-xs font-medium text-primary-foreground',
          cancelButton: 'rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground',
          error: 'border-destructive/40',
          success: 'border-success/40',
        },
      }}
    />
  );
}

export { toast } from 'sonner';
