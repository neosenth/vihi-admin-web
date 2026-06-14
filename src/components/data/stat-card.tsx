import * as React from 'react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  loading,
  accent,
  onClick,
  children,
}: {
  label: string;
  value: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  hint?: React.ReactNode;
  loading?: boolean;
  accent?: 'primary' | 'success' | 'warning' | 'destructive' | 'info';
  onClick?: () => void;
  children?: React.ReactNode;
}) {
  const accentText =
    accent === 'success'
      ? 'text-success'
      : accent === 'warning'
        ? 'text-warning-foreground dark:text-warning'
        : accent === 'destructive'
          ? 'text-destructive'
          : accent === 'info'
            ? 'text-info'
            : 'text-primary';

  return (
    <Card
      onClick={onClick}
      className={cn('p-5 transition-colors', onClick && 'cursor-pointer hover:border-primary/40 hover:bg-accent/30')}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        {Icon && (
          <span className={cn('flex size-8 items-center justify-center rounded-lg bg-muted', accentText)}>
            <Icon className="size-4" />
          </span>
        )}
      </div>
      <div className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">
        {loading ? <Skeleton className="h-8 w-20" /> : value}
      </div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
      {children && <div className="mt-3">{children}</div>}
    </Card>
  );
}
