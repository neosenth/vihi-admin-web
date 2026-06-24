import { describe, expect, it } from 'vitest';
import { cleanEnum, formatMoney, getReasonLabel, initials, maskContact, toNum } from './format';

describe('getReasonLabel', () => {
  it('returns the dash when there is no reason (non-failed attempts)', () => {
    expect(getReasonLabel(undefined, undefined)).toBe('—');
    expect(getReasonLabel('', '')).toBe('—');
  });
  it('prefers the server-provided message', () => {
    expect(getReasonLabel('liveness_failed', 'Custom server message')).toBe('Custom server message');
  });
  it('falls back to a friendly label for a known code', () => {
    expect(getReasonLabel('duplicate_government_id')).toBe('Aadhaar already verified on another account');
  });
  it('humanizes an unknown code rather than showing "unknown"', () => {
    expect(getReasonLabel('some_new_code')).toBe('some new code');
  });
});

describe('cleanEnum', () => {
  it('strips 2-segment proto prefixes', () => {
    expect(cleanEnum('VERIFICATION_STATUS_VERIFIED')).toBe('verified');
    expect(cleanEnum('STAFF_STATUS_ACTIVE')).toBe('active');
    expect(cleanEnum('USER_ROLE_SUPER_ADMIN')).toBe('super admin');
    expect(cleanEnum('CONTENT_TYPE_VIDEO_POST')).toBe('video post');
  });

  it('strips 3-segment proto prefixes', () => {
    expect(cleanEnum('CONTENT_MODERATION_STATE_UNDER_REVIEW')).toBe('under review');
    expect(cleanEnum('CONTENT_MODERATION_STATE_POLICY_TOMBSTONED')).toBe('policy tombstoned');
    expect(cleanEnum('VERIFICATION_BADGE_STATE_GOVERNMENT_ID_VERIFIED')).toBe('government id verified');
    expect(cleanEnum('GOVERNMENT_ID_TYPE_AADHAAR')).toBe('aadhaar');
  });

  it('handles missing values', () => {
    expect(cleanEnum(undefined)).toBe('unknown');
    expect(cleanEnum('')).toBe('unknown');
  });
});

describe('toNum', () => {
  it('coerces protojson int64 strings', () => {
    expect(toNum('1700000000')).toBe(1700000000);
    expect(toNum(42)).toBe(42);
    expect(toNum(undefined)).toBe(0);
    expect(toNum('')).toBe(0);
  });
});

describe('maskContact', () => {
  it('masks email but keeps the domain', () => {
    const masked = maskContact('alice@example.com');
    expect(masked.startsWith('al')).toBe(true);
    expect(masked.endsWith('@example.com')).toBe(true);
    expect(masked).not.toBe('alice@example.com');
  });
  it('masks a phone tail', () => {
    expect(maskContact('+919876543210').endsWith('210')).toBe(true);
  });
  it('handles empty', () => {
    expect(maskContact(undefined)).toBe('—');
  });
});

describe('initials', () => {
  it('builds initials from a name', () => {
    expect(initials('Jane Doe')).toBe('JD');
    expect(initials('madonna')).toBe('M');
    expect(initials('')).toBe('?');
  });
});

describe('formatMoney', () => {
  it('formats with a currency code', () => {
    expect(formatMoney(1000, 'INR')).toContain('1,000');
    expect(formatMoney(0, '')).toBe('0');
  });
});
