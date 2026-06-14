import * as React from 'react';
import { Link } from 'react-router-dom';
import { EyeOff, RotateCcw, Trash2 } from 'lucide-react';
import { useContentActions, useContentDetail, type ModerationAction } from './queries';
import { useAuth } from '@/lib/auth';
import { cleanEnum, formatDate } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SheetBody, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { DetailRow, DetailSection, IdValue } from '@/components/data/detail';
import { ConfirmDialog } from '@/components/data/confirm-dialog';
import { ModerationBadge } from '@/components/status';
import { HlsPlayer } from '@/components/media/hls-player';
import { toast } from '@/components/ui/sonner';

export function ContentDetail({ contentId }: { contentId: string }) {
  const { data, isLoading } = useContentDetail(contentId);
  const { can } = useAuth();
  const { moderate } = useContentActions(contentId);
  const [action, setAction] = React.useState<ModerationAction | null>(null);
  const c = data?.content;

  if (isLoading || !c) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>Content</SheetTitle>
        </SheetHeader>
        <SheetBody className="space-y-3">
          <Skeleton className="mx-auto aspect-[9/16] w-full max-w-[260px]" />
          <Skeleton className="h-24 w-full" />
        </SheetBody>
      </>
    );
  }

  const isVideo = c.contentType?.includes('VIDEO');
  const ms = c.moderationState;
  const isHidden = ms === 'CONTENT_MODERATION_STATE_HIDDEN';
  const isTombstoned = ms === 'CONTENT_MODERATION_STATE_POLICY_TOMBSTONED';

  async function runConfirm(reason: string) {
    if (!action || !c) return;
    await moderate.mutateAsync({ contentId: c.contentId, action, reason });
    toast.success(`Content ${action.toLowerCase()}d`);
  }

  return (
    <>
      <SheetHeader>
        <div className="flex flex-wrap items-center gap-2 pr-8">
          <SheetTitle>Content</SheetTitle>
          <Badge tone={isVideo ? 'primary' : 'info'}>{cleanEnum(c.contentType)}</Badge>
          <ModerationBadge state={c.moderationState} />
        </div>
      </SheetHeader>

      <SheetBody className="space-y-6">
        <HlsPlayer src={c.hlsUrl} poster={c.thumbnailUrl} />

        {c.bodyText && (
          <DetailSection title="Caption">
            <p className="whitespace-pre-wrap break-words text-sm">{c.bodyText}</p>
          </DetailSection>
        )}

        <DetailSection title="Details">
          <div className="divide-y">
            <DetailRow label="Content ID"><IdValue value={c.contentId} /></DetailRow>
            <DetailRow label="Creator">
              <Link to={`/users?selected=${c.creatorId}`} className="text-primary hover:underline">
                <IdValue value={c.creatorId} />
              </Link>
            </DetailRow>
            <DetailRow label="State">{cleanEnum(c.state)}</DetailRow>
            <DetailRow label="Visibility">{cleanEnum(c.visibility)}</DetailRow>
            <DetailRow label="Created">{formatDate(c.createdAt)}</DetailRow>
            <DetailRow label="Updated">{formatDate(c.updatedAt)}</DetailRow>
          </div>
        </DetailSection>
      </SheetBody>

      {can('content.moderate') && !isTombstoned && (
        <SheetFooter className="flex-wrap">
          {isHidden ? (
            <Button variant="outline" size="sm" onClick={() => setAction('Restore')}>
              <RotateCcw /> Restore
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setAction('Hide')}>
              <EyeOff /> Hide
            </Button>
          )}
          <Button variant="destructive" size="sm" onClick={() => setAction('Tombstone')}>
            <Trash2 /> Tombstone
          </Button>
        </SheetFooter>
      )}
      {can('content.moderate') && isTombstoned && (
        <SheetFooter>
          <p className="text-xs text-muted-foreground">This content has been tombstoned (permanent). No further actions.</p>
        </SheetFooter>
      )}

      <ConfirmDialog
        open={action !== null}
        onOpenChange={(v) => !v && setAction(null)}
        title={action ? `${action} content` : ''}
        description={
          action === 'Tombstone'
            ? 'Permanently remove this content for a policy violation. This cannot be undone.'
            : `Set this content to ${action?.toLowerCase()}d.`
        }
        confirmLabel={action ?? 'Confirm'}
        destructive={action === 'Tombstone' || action === 'Hide'}
        requireReason
        onConfirm={runConfirm}
      />
    </>
  );
}
