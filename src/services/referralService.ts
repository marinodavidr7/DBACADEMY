import type { Referral } from '../types';

const PENDING_REF_KEY = 'dba_pending_ref';
const PENDING_REF_COURSE_KEY = 'dba_pending_ref_course';
export const REFERRAL_UPDATED_EVENT = 'dbacademy:referral-updated';

export interface ReferralProgramSummary {
  active: boolean;
  welcomeDiscountPercent: number;
  referrerRewardPercent: number;
  referrerRewardMinCents: number;
  retentionDays: number;
  maxRewardsPerReferrerPerMonth: number;
}

export interface MyReferralsResponse {
  referralCode: string;
  referredBy?: string;
  program: ReferralProgramSummary;
  myReferrals: Referral[];
  totalRewardsCents: number;
  pendingRewardsCents: number;
}

export interface WelcomeEligibilityResponse {
  eligible: boolean;
  programActive: boolean;
  welcomeDiscountPercent: number;
  referredBy?: string;
}

export function normalizeReferralCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function captureReferralFromUrl(): { code: string | null; courseId: string | null } {
  if (typeof window === 'undefined') return { code: null, courseId: null };
  const url = new URL(window.location.href);
  const rawRef = url.searchParams.get('ref');
  const rawCourse = url.searchParams.get('course');
  const safeCourse = rawCourse && /^[a-zA-Z0-9_-]{1,128}$/.test(rawCourse.trim()) ? rawCourse.trim() : null;

  let capturedCode: string | null = null;
  if (rawRef) {
    const normalized = normalizeReferralCode(rawRef);
    if (/^[A-Z0-9_-]{4,32}$/.test(normalized)) {
      capturedCode = normalized;
      try {
        localStorage.setItem(PENDING_REF_KEY, normalized);
        if (safeCourse) {
          localStorage.setItem(PENDING_REF_COURSE_KEY, safeCourse);
        } else {
          localStorage.removeItem(PENDING_REF_COURSE_KEY);
        }
      } catch {
        // Ignore storage errors
      }
    }
    url.searchParams.delete('ref');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  }

  return { code: capturedCode, courseId: safeCourse };
}

export function getPendingReferral(): { code: string; courseId?: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const code = localStorage.getItem(PENDING_REF_KEY);
    if (!code) return null;
    const courseId = localStorage.getItem(PENDING_REF_COURSE_KEY) || undefined;
    return { code, courseId };
  } catch {
    return null;
  }
}

export function clearPendingReferral(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(PENDING_REF_KEY);
    localStorage.removeItem(PENDING_REF_COURSE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function buildCourseReferralLink(referralCode: string, courseId?: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://dbacademy.rd';
  const url = new URL('/', origin);
  if (courseId) {
    url.searchParams.set('course', courseId);
  }
  if (referralCode) {
    url.searchParams.set('ref', referralCode);
  }
  return url.toString();
}

export async function fetchMyReferrals(idToken: string): Promise<MyReferralsResponse> {
  const res = await fetch('/api/referrals/my', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'No se pudo cargar tu enlace de referidos.');
  }
  return data as MyReferralsResponse;
}

export async function claimReferralCode(
  idToken: string,
  code: string,
  courseId?: string
): Promise<{ status: number; ok: boolean; welcomeDiscountPercent?: number; programActive?: boolean; error?: string }> {
  const res = await fetch('/api/referrals/claim', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ code, ...(courseId ? { courseId } : {}) }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(REFERRAL_UPDATED_EVENT));
  }
  return {
    status: res.status,
    ok: res.ok,
    welcomeDiscountPercent: typeof data?.welcomeDiscountPercent === 'number' ? data.welcomeDiscountPercent : undefined,
    programActive: typeof data?.programActive === 'boolean' ? data.programActive : undefined,
    error: typeof data?.error === 'string' ? data.error : undefined,
  };
}

export async function fetchWelcomeEligibility(idToken: string): Promise<WelcomeEligibilityResponse> {
  const res = await fetch('/api/referrals/welcome-eligibility', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) {
    return { eligible: false, programActive: false, welcomeDiscountPercent: 0 };
  }
  return (await res.json()) as WelcomeEligibilityResponse;
}

export async function completeReferralPurchase(
  idToken: string,
  orderId: string,
  courseId: string
): Promise<void> {
  await fetch('/api/referrals/complete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ orderId, courseId }),
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(REFERRAL_UPDATED_EVENT));
  }
}
