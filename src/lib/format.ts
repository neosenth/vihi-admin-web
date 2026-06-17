import type { Int64 } from './types';

/** Coerce a protojson int64 (string) or number into a number. */
export function toNum(value: Int64 | undefined | null): number {
  if (value === undefined || value === null || value === '') return 0;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Format a unix-seconds timestamp as a medium date + short time. */
export function formatDate(value?: Int64): string {
  const n = toNum(value);
  if (!n) return 'never';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(n * 1000));
}

/** Format a unix-seconds timestamp as a short date only. */
export function formatDay(value?: Int64): string {
  const n = toNum(value);
  if (!n) return '—';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(n * 1000));
}

const RELATIVE = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
const RELATIVE_STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31536000],
  ['month', 2592000],
  ['week', 604800],
  ['day', 86400],
  ['hour', 3600],
  ['minute', 60],
];

/** Human relative time, e.g. "3 hours ago". */
export function formatRelative(value?: Int64): string {
  const n = toNum(value);
  if (!n) return 'never';
  const diff = n - Date.now() / 1000;
  const abs = Math.abs(diff);
  for (const [unit, secs] of RELATIVE_STEPS) {
    if (abs >= secs) return RELATIVE.format(Math.round(diff / secs), unit);
  }
  return RELATIVE.format(Math.round(diff), 'second');
}

// Known proto enum prefixes (longest first) so multi-segment prefixes like
// CONTENT_MODERATION_STATE_ strip correctly instead of leaving "state ...".
const ENUM_PREFIXES = [
  'VERIFICATION_BADGE_STATE_',
  'CONTENT_MODERATION_STATE_',
  'INTERNAL_PAYMENT_STATUS_',
  'PAYOUT_ACCOUNT_STATUS_',
  'DISPUTE_STATUS_',
  'GOVERNMENT_ID_TYPE_',
  'VERIFICATION_PROVIDER_',
  'VERIFICATION_METHOD_',
  'VERIFICATION_STATUS_',
  'VERIFICATION_TYPE_',
  'CONTENT_VISIBILITY_',
  'CONTENT_STATE_',
  'CONTENT_TYPE_',
  'GIG_STATUS_',
  'STAFF_STATUS_',
  'ADMIN_ROLE_',
  'USER_ROLE_',
  'AUTH_PROVIDER_',
  'GENDER_',
];

/** Strip an UPPER_SNAKE proto enum prefix and humanize: "VERIFICATION_STATUS_VERIFIED" -> "verified". */
export function cleanEnum(value?: string): string {
  if (!value) return 'unknown';
  let v = value;
  for (const prefix of ENUM_PREFIXES) {
    if (v.startsWith(prefix)) {
      v = v.slice(prefix.length);
      break;
    }
  }
  return v.replace(/_/g, ' ').toLowerCase().trim() || value.toLowerCase();
}

// Friendly fallbacks for verification failure codes, used only when the server
// didn't supply a message (older rows). The server now sends a clean
// failure_message for failures, so this is a safety net.
const VERIFICATION_REASON_LABELS: Record<string, string> = {
  liveness_failed: 'Selfie liveness check failed',
  ai_analysis_failed: 'Selfie analysis could not be completed',
  aadhaar_face_match_failed: 'Aadhaar photo did not match the selfie',
  face_match_analysis_failed: 'Face match could not be completed',
  duplicate_government_id: 'Aadhaar already verified on another account',
  selfie_artifact_missing: 'No verified selfie available for face match',
  aadhaar_portrait_missing: 'Could not read the Aadhaar photo',
  digio_create_failed: 'Could not start Aadhaar verification',
  digio_gateway_token_missing: 'Could not start Aadhaar verification',
  digio_verification_failed: 'DigiLocker Aadhaar verification failed',
  digilocker_action_failed: 'DigiLocker Aadhaar verification failed',
  digilocker_action_expired: 'DigiLocker session expired',
  aadhaar_evidence_missing: 'Aadhaar details were not available',
  digio_request_expired: 'Aadhaar verification request expired',
  verification_timeout: 'Timed out before completing',
  attempt_expired: 'Session expired before completing',
  superseded: 'Replaced by a newer attempt',
};

/**
 * Human-readable reason for a verification attempt. Prefers the server-provided
 * message; falls back to a code label. Returns "—" when there is no reason
 * (e.g. verified/pending/processing attempts) instead of a bogus "unknown".
 */
export function getReasonLabel(reasonCode?: string, failureMessage?: string): string {
  if (failureMessage && failureMessage.trim()) return failureMessage;
  if (reasonCode && reasonCode.trim()) return VERIFICATION_REASON_LABELS[reasonCode] ?? cleanEnum(reasonCode);
  return '—';
}

/** Last segment of a proto enum, lowercased: "GIG_STATUS_OPEN" -> "open". */
export function enumLabel(value?: string): string {
  if (!value) return 'unknown';
  const cleaned = cleanEnum(value);
  return cleaned;
}

export function titleCase(value?: string): string {
  const v = cleanEnum(value);
  return v.replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Compact large counts: 1234 -> "1.2K". */
export function formatCount(value?: Int64): string {
  const n = toNum(value);
  return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

export function formatNumber(value?: Int64): string {
  return new Intl.NumberFormat().format(toNum(value));
}

/** Format a money amount with its currency code. */
export function formatMoney(amount?: Int64, currency?: string): string {
  const n = toNum(amount);
  const code = (currency || '').toUpperCase();
  try {
    if (code) return new Intl.NumberFormat(undefined, { style: 'currency', currency: code }).format(n);
  } catch {
    /* unknown currency code — fall through */
  }
  return code ? `${code} ${formatNumber(n)}` : formatNumber(n);
}

export function initials(name?: string, fallback = '?'): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return fallback;
  const parts = trimmed.split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? '').join('') || fallback;
}

/** Mask a contact value, keeping a hint of the original. */
export function maskContact(value?: string): string {
  if (!value) return '—';
  if (value.includes('@')) {
    const [user, domain] = value.split('@');
    const head = user.slice(0, 2);
    return `${head}${'•'.repeat(Math.max(1, user.length - 2))}@${domain}`;
  }
  const tail = value.slice(-3);
  return `${'•'.repeat(Math.max(2, value.length - 3))}${tail}`;
}

export function shortId(id?: string, len = 8): string {
  if (!id) return '—';
  return id.length > len ? id.slice(0, len) : id;
}

/** Compose a display name from first/last parts, collapsing blanks. */
export function fullName(first?: string, last?: string): string {
  return [first, last].map((s) => (s || '').trim()).filter(Boolean).join(' ');
}
