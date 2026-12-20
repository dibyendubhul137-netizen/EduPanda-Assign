import { KEY_PLAN_CATALOG } from '../../shared/appContacts.js';
import type { PlanCode } from '../../shared/types';

export const APP_BRAND = {
  appName: 'EduPanda Assign',
  shortName: 'EduPanda',
  company: 'DIBYENDU TECH',
  version: '3.2.0',
  // Cache-busted references to RED & WHITE logo and Panda Mascot
  logoPath: './assets/logo.png?v=20261220r',
  mascotPath: './assets/panda-mascot.png?v=20261220r',
  packageId: 'com.dibyendutech.edupanda',
} as const;

const DEVICE_UID_KEY = 'edupanda.deviceUid.v1';
const USER_SESSION_KEY = 'edupanda.userSession.v3';
const DAILY_USAGE_KEY = 'edupanda.dailyUsage.v3';

export interface StoredUserSession {
  fullName: string;
  mobile: string;
  accessKey: string;
  deviceUid: string;
  status: 'LOCKED' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'BLOCKED' | 'EXPIRED';
  planCode: PlanCode;
  dailyPageQuota: number;
  dailyAssignmentQuota: number;
  expiresAt?: string;
  lastCheckedAt: string;
  message?: string;
}

export interface DailyUsageState {
  dateStamp: string;
  assignmentsUsed: number;
  pagesUsed: number;
}

export function getTodayStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getOrCreateDeviceUid(): string {
  try {
    const existing = localStorage.getItem(DEVICE_UID_KEY);
    if (existing && existing.length >= 10) return existing;
    const rand = new Uint32Array(2);
    crypto.getRandomValues(rand);
    const code = `${rand[0].toString(36).toUpperCase().slice(0, 5)}-${rand[1].toString(36).toUpperCase().slice(0, 5)}`;
    const uid = `EP-${code}`;
    localStorage.setItem(DEVICE_UID_KEY, uid);
    return uid;
  } catch {
    return `EP-${Date.now().toString(36).toUpperCase().slice(-8)}`;
  }
}

export function loadUserSession(): StoredUserSession | null {
  try {
    const raw = localStorage.getItem(USER_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredUserSession;
  } catch {
    return null;
  }
}

export function saveUserSession(session: StoredUserSession | null): void {
  try {
    if (!session) localStorage.removeItem(USER_SESSION_KEY);
    else localStorage.setItem(USER_SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

function getUsageStorageKey(accessKey?: string, mobile?: string): string {
  const cleanKey = (accessKey || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const cleanMobile = (mobile || '').replace(/\D/g, '').slice(-12);
  if (cleanKey && cleanMobile) return `${DAILY_USAGE_KEY}.${cleanMobile}_${cleanKey}`;
  return cleanKey ? `${DAILY_USAGE_KEY}.${cleanKey}` : `${DAILY_USAGE_KEY}.anon`;
}

export function loadDailyUsage(accessKey?: string, mobile?: string): DailyUsageState {
  const today = getTodayStamp();
  const key = getUsageStorageKey(accessKey, mobile);
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as DailyUsageState;
      if (parsed.dateStamp === today) return parsed;
    }
  } catch {
    // ignore
  }
  const fresh: DailyUsageState = { dateStamp: today, assignmentsUsed: 0, pagesUsed: 0 };
  localStorage.setItem(key, JSON.stringify(fresh));
  return fresh;
}

export function recordDailyUsage(pagesCount: number, accessKey?: string, mobile?: string): DailyUsageState {
  const key = getUsageStorageKey(accessKey, mobile);
  const curr = loadDailyUsage(accessKey, mobile);
  const next: DailyUsageState = {
    dateStamp: getTodayStamp(),
    assignmentsUsed: curr.assignmentsUsed + 1,
    pagesUsed: Math.max(0, curr.pagesUsed + pagesCount),
  };
  localStorage.setItem(key, JSON.stringify(next));
  return next;
}

export function getEffectiveQuota(session: StoredUserSession): {
  pageQuota: number;
  assignmentQuota: number;
  allowDiagrams: boolean;
  allowCoverArt: boolean;
} {
  const plan = KEY_PLAN_CATALOG[session.planCode] || KEY_PLAN_CATALOG.ENTRY_100;
  return {
    pageQuota: session.dailyPageQuota || plan.dailyPageQuota,
    assignmentQuota: session.dailyAssignmentQuota || plan.dailyAssignmentQuota,
    allowDiagrams: plan.allowDiagrams,
    allowCoverArt: plan.allowCoverArt,
  };
}

/**
 * Smart Page Estimator: predicts realistic handwritten A4 page count before generation.
 */
export function estimateHandwrittenPages(input: {
  topic: string;
  track: 'school' | 'college';
  requestedPages: number;
  includeDiagrams: boolean;
  includeCoverIndex: boolean;
}): number {
  const words = input.topic.trim().split(/\s+/).filter(Boolean).length;
  const complexityBoost = words > 7 ? 1 : 0;
  const diagramBoost = input.includeDiagrams ? 1 : 0;
  const coverBoost = input.includeCoverIndex ? 1 : 0;
  const base = Math.max(1, input.requestedPages);
  return Math.min(20, base + complexityBoost + diagramBoost + coverBoost);
}

/**
 * Partial Quota Engine:
 * Example: 11 estimated pages with 6 remaining -> allowedPages: 6, blockedPages: 5
 */
export function evaluatePartialQuota(
  session: StoredUserSession,
  usage: DailyUsageState,
  estimatedPages: number,
): {
  remainingPages: number;
  allowedPages: number;
  blockedPages: number;
  isPartial: boolean;
  isExhausted: boolean;
  message?: string;
} {
  const { pageQuota } = getEffectiveQuota(session);
  if (pageQuota >= 999) {
    return {
      remainingPages: 999,
      allowedPages: estimatedPages,
      blockedPages: 0,
      isPartial: false,
      isExhausted: false,
    };
  }
  const remaining = Math.max(0, pageQuota - usage.pagesUsed);
  if (remaining <= 0) {
    return {
      remainingPages: 0,
      allowedPages: 0,
      blockedPages: estimatedPages,
      isPartial: false,
      isExhausted: true,
      message: 'Daily limit quota reached / Upgrade required',
    };
  }
  if (estimatedPages > remaining) {
    return {
      remainingPages: remaining,
      allowedPages: remaining,
      blockedPages: estimatedPages - remaining,
      isPartial: true,
      isExhausted: false,
      message: `Estimated ${estimatedPages} pages, but only ${remaining} page${remaining === 1 ? '' : 's'} remain today. You can render the first ${remaining} page${remaining === 1 ? '' : 's'} now or upgrade your plan.`,
    };
  }
  return {
    remainingPages: remaining,
    allowedPages: estimatedPages,
    blockedPages: 0,
    isPartial: false,
    isExhausted: false,
  };
}
