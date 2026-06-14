import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { initials, shortId } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { AdminUserIdentity } from '@/lib/types';

/** Build an id→identity lookup from a list response's `users` array. */
export function identityLookup(users?: AdminUserIdentity[]): (id?: string) => AdminUserIdentity | undefined {
  const map = new Map((users ?? []).map((u) => [u.userId, u]));
  return (id?: string) => (id ? map.get(id) : undefined);
}

export interface IdentityCellProps {
  /** Human handle shown as the primary line. */
  username?: string;
  /** Full name shown as the sub line beneath the username. */
  name?: string;
  avatarUrl?: string;
  /** Identifier used for the avatar/short-id fallback when no username is known. */
  fallbackId?: string;
  /** Optional sub-line shown when no name is available (e.g. masked contact). */
  secondaryFallback?: string;
  hideAvatar?: boolean;
  className?: string;
}

/**
 * Shared user-identity cell for tables: shows `@username` with the full name as
 * a muted sub-line. Falls back to a short id when the username is unknown (e.g.
 * an unresolved actor). Used wherever a row references a user.
 */
export function IdentityCell({
  username,
  name,
  avatarUrl,
  fallbackId,
  secondaryFallback,
  hideAvatar,
  className,
}: IdentityCellProps) {
  const handle = username?.trim();
  const display = name?.trim();
  const primary = handle || shortId(fallbackId, 12);
  const secondary = display || (handle ? secondaryFallback?.trim() : undefined);

  return (
    <div className={cn('flex items-center gap-3', className)}>
      {!hideAvatar && (
        <Avatar className="size-8">
          {avatarUrl && <AvatarImage src={avatarUrl} alt={primary} />}
          <AvatarFallback>{initials(handle || display)}</AvatarFallback>
        </Avatar>
      )}
      <div className="min-w-0">
        <div className={cn('truncate font-medium', !handle && 'font-mono text-xs')}>{primary}</div>
        {secondary && <div className="truncate text-xs text-muted-foreground">{secondary}</div>}
      </div>
    </div>
  );
}
