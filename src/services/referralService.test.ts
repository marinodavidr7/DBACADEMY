import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildCourseReferralLink,
  captureReferralFromUrl,
  clearPendingReferral,
  getPendingReferral,
  normalizeReferralCode,
} from './referralService';

describe('referralService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('normalizes referral codes to uppercase safe characters', () => {
    expect(normalizeReferralCode(' dba-ab12! ')).toBe('DBA-AB12');
    expect(normalizeReferralCode('ref_99x')).toBe('REF_99X');
  });

  it('builds general and course-specific referral links', () => {
    vi.stubGlobal('window', { location: { origin: 'https://dbacademy.rd' } });
    expect(buildCourseReferralLink('DBA-123456')).toBe('https://dbacademy.rd/?ref=DBA-123456');
    expect(buildCourseReferralLink('DBA-123456', 'excel-basico-05')).toBe(
      'https://dbacademy.rd/?course=excel-basico-05&ref=DBA-123456'
    );
  });

  it('captures ?ref and ?course from URL, stores pending referral, and cleans ?ref', () => {
    const store = new Map<string, string>();
    const replaceState = vi.fn();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    });
    vi.stubGlobal('window', {
      location: { href: 'https://dbacademy.rd/?course=sql-01&ref=dba-k9p2m3' },
      history: { replaceState },
    });

    const captured = captureReferralFromUrl();
    expect(captured).toEqual({ code: 'DBA-K9P2M3', courseId: 'sql-01' });
    expect(getPendingReferral()).toEqual({ code: 'DBA-K9P2M3', courseId: 'sql-01' });
    expect(replaceState).toHaveBeenCalledWith({}, '', '/?course=sql-01');

    clearPendingReferral();
    expect(getPendingReferral()).toBeNull();
  });
});
