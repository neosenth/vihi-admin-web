import { Badge, type BadgeTone } from '@/components/ui/badge';
import { cleanEnum } from '@/lib/format';
import type { InternalUser } from '@/lib/types';

/** Map a verification status enum to a badge tone. */
export function verificationTone(status?: string): BadgeTone {
  switch (status) {
    case 'VERIFICATION_STATUS_VERIFIED':
      return 'success';
    case 'VERIFICATION_STATUS_PENDING':
    case 'VERIFICATION_STATUS_PROCESSING':
    case 'VERIFICATION_STATUS_MANUAL_REVIEW':
      return 'warning';
    case 'VERIFICATION_STATUS_FAILED':
      return 'destructive';
    case 'VERIFICATION_STATUS_REVOKED':
      return 'destructive';
    case 'VERIFICATION_STATUS_EXPIRED':
      return 'muted';
    default:
      return 'muted';
  }
}

export function moderationTone(state?: string): BadgeTone {
  switch (state) {
    case 'CONTENT_MODERATION_STATE_NONE':
    case 'CONTENT_MODERATION_STATE_RESTORED':
      return 'success';
    case 'CONTENT_MODERATION_STATE_UNDER_REVIEW':
      return 'warning';
    case 'CONTENT_MODERATION_STATE_HIDDEN':
      return 'warning';
    case 'CONTENT_MODERATION_STATE_POLICY_TOMBSTONED':
      return 'destructive';
    default:
      return 'muted';
  }
}


export function contentStateTone(state?: string): BadgeTone {
  switch (state) {
    case 'CONTENT_STATE_LIVE':
      return 'success';
    case 'CONTENT_STATE_DRAFT':
      return 'muted';
    case 'CONTENT_STATE_ARCHIVED':
      return 'warning';
    case 'CONTENT_STATE_TOMBSTONED':
      return 'destructive';
    default:
      return 'muted';
  }
}

/** Tone for payment / payout statuses (payment.v1.InternalPaymentStatus strings). */
export function paymentTone(status?: string): BadgeTone {
  switch (status) {
    case 'INTERNAL_PAYMENT_STATUS_RELEASED':
    case 'INTERNAL_PAYMENT_STATUS_PAID_OUT':
      return 'success';
    case 'INTERNAL_PAYMENT_STATUS_AUTHORIZED':
    case 'INTERNAL_PAYMENT_STATUS_HELD':
      return 'info';
    case 'INTERNAL_PAYMENT_STATUS_CREATED':
      return 'warning';
    case 'INTERNAL_PAYMENT_STATUS_REFUNDED':
      return 'primary';
    case 'INTERNAL_PAYMENT_STATUS_FAILED':
      return 'destructive';
    default:
      return 'muted';
  }
}

/** Tone for dispute statuses (payment.v1.DisputeStatus strings). */
export function disputeTone(status?: string): BadgeTone {
  switch (status) {
    case 'DISPUTE_STATUS_OPEN':
      return 'warning';
    case 'DISPUTE_STATUS_RESOLVED_REFUND':
      return 'primary';
    case 'DISPUTE_STATUS_RESOLVED_RELEASE':
      return 'success';
    case 'DISPUTE_STATUS_CLOSED':
      return 'muted';
    default:
      return 'muted';
  }
}

/** Tone for a provider profile moderation status (free-form enum strings). */
export function providerTone(status?: string): BadgeTone {
  const s = (status || '').toUpperCase();
  if (s.includes('LIVE') || s.includes('APPROVED') || s.includes('ACTIVE') || s.includes('VERIFIED')) return 'success';
  if (s.includes('PENDING') || s.includes('REVIEW') || s.includes('SUBMITTED')) return 'warning';
  if (s.includes('ONBOARDING')) return 'info';
  if (
    s.includes('SUSPENDED') ||
    s.includes('REJECTED') ||
    s.includes('BLOCKED') ||
    s.includes('BANNED') ||
    s.includes('DISABLED')
  )
    return 'destructive';
  return 'muted';
}

/** Tone for a provider payout-account status (free-form enum strings). */
export function payoutAccountTone(status?: string): BadgeTone {
  const s = (status || '').toUpperCase();
  if (s.includes('ACTIVE') || s.includes('VERIFIED') || s.includes('ENABLED')) return 'success';
  if (s.includes('PENDING') || s.includes('RESTRICTED') || s.includes('REVIEW')) return 'warning';
  if (s.includes('SUSPENDED') || s.includes('DISABLED') || s.includes('REJECTED')) return 'destructive';
  return 'muted';
}

export function ProviderStatusBadge({ status }: { status?: string }) {
  return <Badge tone={providerTone(status)} dot>{cleanEnum(status)}</Badge>;
}

/** Self-labeling payout-account badge (the raw "none"/"active" string was a
 * mystery state in the provider panel; this is a best-effort hint derived from
 * payout_ready — the authoritative status lives in payment-service). */
export function PayoutAccountBadge({ status }: { status?: string }) {
  const s = (status || '').toLowerCase();
  const label = s === '' || s === 'none' ? 'Payout: not set up' : s === 'active' ? 'Payout: ready' : `Payout: ${cleanEnum(status)}`;
  return <Badge tone={payoutAccountTone(status)} dot>{label}</Badge>;
}

export function PaymentStatusBadge({ status }: { status?: string }) {
  return <Badge tone={paymentTone(status)} dot>{cleanEnum(status)}</Badge>;
}

/** Payouts reuse InternalPaymentStatus, so they share the payment tone map. */
export function PayoutStatusBadge({ status }: { status?: string }) {
  return <Badge tone={paymentTone(status)} dot>{cleanEnum(status)}</Badge>;
}

export function DisputeStatusBadge({ status }: { status?: string }) {
  return <Badge tone={disputeTone(status)} dot>{cleanEnum(status)}</Badge>;
}

export function VerificationStatusBadge({ status }: { status?: string }) {
  return <Badge tone={verificationTone(status)} dot>{cleanEnum(status)}</Badge>;
}

export function ModerationBadge({ state }: { state?: string }) {
  return <Badge tone={moderationTone(state)} dot>{cleanEnum(state)}</Badge>;
}

/** Derive a user's effective account state. */
export function UserStateBadge({ user }: { user: Pick<InternalUser, 'isBanned' | 'deletionPending'> }) {
  if (user.isBanned) return <Badge tone="destructive" dot>banned</Badge>;
  if (user.deletionPending) return <Badge tone="warning" dot>deleting</Badge>;
  return <Badge tone="success" dot>active</Badge>;
}

export function StaffStatusBadge({ status, passwordResetRequired }: { status?: string; passwordResetRequired?: boolean }) {
  if (passwordResetRequired) return <Badge tone="warning" dot>password reset</Badge>;
  const tone: BadgeTone =
    status === 'STAFF_STATUS_ACTIVE' ? 'success' : status === 'STAFF_STATUS_SUSPENDED' ? 'warning' : 'destructive';
  return <Badge tone={tone} dot>{cleanEnum(status)}</Badge>;
}
