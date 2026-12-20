import { KEY_PLAN_CATALOG } from './appContacts.js';
import {
  DEFAULT_APP_LIMITS,
  firebaseConfig,
  isFirebaseConfigured,
} from './firebaseConfig.js';
import { sendSilentAccessAlert } from './telegramConfig.js';
import type {
  AccessKeyRecord,
  AccessRequestRecord,
  AccessVerifyResult,
  ActivationHistoryItem,
  AnnouncementRecord,
  AppLimitsConfig,
  AuditLogRecord,
  NotificationAudience,
  NotificationCategory,
  NotificationPrefs,
  NotificationRecord,
  PlanCode,
  PlanConfig,
  RemoteAppConfig,
  RequestStatus,
  UserUsageRecord,
} from './types';

/* ======================================================================
   SHARED REGISTRY CLIENT (EduPanda Assign + EduPanda Admin)
   - ₹0 free-tier design: Firebase Spark Firestore REST when enabled: true.
   - Cross-Port Local Bridge during dev & localStorage offline fallback.
   - Cryptographically secure key generation + SHA-256 hashing.
   - Server-side quota tracking + Remote Config + Dynamic Plans + Notifications.
   ====================================================================== */

const LOCAL_KEYS = {
  requests: 'edupanda.registry.requests.v3',
  keys: 'edupanda.registry.keys.v3',
  limits: 'edupanda.registry.limits.v3',
  remoteConfig: 'edupanda.registry.remoteConfig.v2',
  plans: 'edupanda.registry.plans.v2',
  notifications: 'edupanda.registry.notifications.v2',
  announcements: 'edupanda.registry.announcements.v2',
  auditLogs: 'edupanda.registry.auditLogs.v2',
  usage: 'edupanda.registry.usage.v2',
} as const;

const CHANNEL_NAME = 'edupanda-registry-sync-v3';
export const INVALID_KEY_ERROR = 'Already in use / Invalid / Expired';

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  announcements: true,
  promotions: true,
  appUpdates: true,
  subscriptions: true,
};

export const DEFAULT_PLANS: Record<PlanCode, PlanConfig> = {
  ENTRY_100: {
    id: 'ENTRY_100',
    name: 'Entry',
    label: 'Entry Access (14 Days)',
    priceInr: 100,
    priceLabel: '₹100',
    durationDays: 14,
    dailyPageQuota: 6,
    dailyAssignmentQuota: 3,
    maxPagesPerDoc: 8,
    allowedExports: ['pdf', 'png', 'jpg', 'pptx'],
    allowDiagrams: true,
    allowCoverArt: true,
    allowDna: true,
    enabled: true,
    prefix: 'EPE',
  },
  SUB_99: {
    id: 'SUB_99',
    name: 'Basic',
    label: 'Basic (30 Days)',
    priceInr: 99,
    priceLabel: '₹99/mo',
    durationDays: 30,
    dailyPageQuota: 12,
    dailyAssignmentQuota: 6,
    maxPagesPerDoc: 16,
    allowedExports: ['pdf', 'png', 'jpg', 'pptx'],
    allowDiagrams: true,
    allowCoverArt: false,
    allowDna: true,
    enabled: true,
    prefix: 'EP99',
  },
  SUB_199: {
    id: 'SUB_199',
    name: 'Standard',
    label: 'Standard (30 Days)',
    priceInr: 199,
    priceLabel: '₹199/mo',
    durationDays: 30,
    dailyPageQuota: 25,
    dailyAssignmentQuota: 12,
    maxPagesPerDoc: 24,
    allowedExports: ['pdf', 'png', 'jpg', 'pptx'],
    allowDiagrams: true,
    allowCoverArt: true,
    allowDna: true,
    enabled: true,
    prefix: 'EP199',
  },
  SUB_399: {
    id: 'SUB_399',
    name: 'Advanced',
    label: 'Advanced (30 Days)',
    priceInr: 399,
    priceLabel: '₹399/mo',
    durationDays: 30,
    dailyPageQuota: 60,
    dailyAssignmentQuota: 30,
    maxPagesPerDoc: 40,
    allowedExports: ['pdf', 'png', 'jpg', 'pptx'],
    allowDiagrams: true,
    allowCoverArt: true,
    allowDna: true,
    enabled: true,
    prefix: 'EP399',
  },
  SUB_999: {
    id: 'SUB_999',
    name: 'Pro',
    label: 'Pro Unlimited (30 Days)',
    priceInr: 999,
    priceLabel: '₹999/mo',
    durationDays: 30,
    dailyPageQuota: 999,
    dailyAssignmentQuota: 999,
    maxPagesPerDoc: 80,
    allowedExports: ['pdf', 'png', 'jpg', 'pptx'],
    allowDiagrams: true,
    allowCoverArt: true,
    allowDna: true,
    enabled: true,
    prefix: 'EP999',
  },
};

export const DEFAULT_REMOTE_CONFIG: RemoteAppConfig = {
  maintenanceMode: false,
  maintenanceMessage: 'EduPanda Assign is undergoing a quick scheduled upgrade. Please check back shortly.',
  telegramPopupEnabled: true,
  telegramAnnouncement: 'Join our official Telegram channel for new features, updates, announcements, and important information.',
  announcementBanner: '',
  promotionalMessage: '',
  updateNotice: '',
  minSupportedVersion: '3.0.0',
  dailyAssignmentLimit: DEFAULT_APP_LIMITS.dailyAssignmentLimit,
  dailyPageLimit: DEFAULT_APP_LIMITS.dailyPageLimit,
  maxPagesPerDoc: 20,
  freeFeaturesEnabled: true,
  features: {
    dnaEnabled: true,
    pptEnabled: true,
    frontPageEnabled: true,
    researchEnabled: true,
    universityReportEnabled: true,
  },
  ads: {
    enabled: false,
    homeBannerEnabled: false,
    nativeAdEnabled: false,
    rewardedQuotaEnabled: false,
    rewardedBonusPages: 2,
    rewardedFeatureEnabled: false,
    disableForPaidPlans: true,
    admobAppId: '',
    bannerUnitId: '',
    nativeUnitId: '',
    rewardedUnitId: '',
  },
  updatedAt: new Date().toISOString(),
};

function notifySync(): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: 'SYNC', at: Date.now() });
      ch.close();
    }
  } catch {
    // ignore
  }
}

export function subscribeSync(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key.startsWith('edupanda.registry.')) onChange();
  };
  window.addEventListener('storage', onStorage);
  let ch: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(CHANNEL_NAME);
      ch.onmessage = () => onChange();
    }
  } catch {
    ch = null;
  }
  return () => {
    window.removeEventListener('storage', onStorage);
    ch?.close();
  };
}

function normalizeKey(raw: string): string {
  return raw.trim().toUpperCase();
}

/** Mask raw access keys before writing to audit logs so raw secrets are never logged. */
function maskKeyForLog(raw: string): string {
  const clean = normalizeKey(raw);
  const parts = clean.split('-');
  if (parts.length >= 2) {
    return `${parts[0]}-****-${parts[parts.length - 1]}`;
  }
  return clean.length > 4 ? `****${clean.slice(-4)}` : '****';
}

function normalizeMobile(raw: string): string {
  return raw.replace(/\D/g, '').slice(-12);
}

function getTodayStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDaysIso(days: number, fromIso?: string): string {
  const base = fromIso ? new Date(fromIso) : new Date();
  if (Number.isNaN(base.getTime()) || base.getTime() < Date.now()) {
    const fresh = new Date();
    fresh.setDate(fresh.getDate() + days);
    return fresh.toISOString();
  }
  base.setDate(base.getDate() + days);
  return base.toISOString();
}

export function isKeyExpired(rec: { expiresAt?: string; status?: string }): boolean {
  if (rec.status === 'EXPIRED' || rec.status === 'REVOKED' || rec.status === 'BLOCKED') return true;
  if (!rec.expiresAt) return false;
  return new Date(rec.expiresAt).getTime() < Date.now();
}

export function isKeyExpiringSoon(rec: { expiresAt?: string; status?: string }, withinDays = 7): boolean {
  if (!rec.expiresAt || isKeyExpired(rec)) return false;
  const ms = new Date(rec.expiresAt).getTime() - Date.now();
  return ms > 0 && ms <= withinDays * 86400 * 1000;
}

/** Cryptographically secure key generator using Web Crypto CSPRNG (no Math.random). */
export function generateAccessKeyCode(planCode: PlanCode): string {
  const prefix = DEFAULT_PLANS[planCode]?.prefix || KEY_PLAN_CATALOG[planCode]?.prefix || 'EP';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    throw new Error('Secure random generator unavailable in this environment.');
  }
  const pick = (offset: number, len: number) =>
    Array.from({ length: len }, (_, i) => chars[bytes[(offset + i) % bytes.length] % chars.length]).join('');
  return `${prefix}-${pick(0, 4)}-${pick(4, 4)}-${pick(8, 4)}`;
}

/** SHA-256 hex digest for secure key hashing & audit verification. */
export async function sha256Hex(input: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(input);
      const buf = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fallback if subtle unavailable in non-HTTPS WebView
  }
  // Deterministic non-crypto fallback only for environments lacking crypto.subtle
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16).padStart(8, '0')}`;
}

function makeRequestId(mobile: string, deviceUid: string): string {
  const m = normalizeMobile(mobile) || 'user';
  const d = deviceUid.replace(/[^A-Z0-9]/gi, '').slice(0, 12).toUpperCase();
  return `${m}_${d}`;
}

function appendHistory(
  existing: ActivationHistoryItem[] | undefined,
  item: ActivationHistoryItem,
): ActivationHistoryItem[] {
  return [item, ...(Array.isArray(existing) ? existing : [])].slice(0, 20);
}

/* ---------- Firestore REST Encoding ---------- */
type FsValue =
  | { stringValue: string }
  | { integerValue: string }
  | { booleanValue: boolean }
  | { nullValue: null };

function fsBase(): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/(default)/documents`;
}

function fsKeyParam(): string {
  return `?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
}

function toFsFields(obj: Record<string, unknown>): Record<string, FsValue> {
  const fields: Record<string, FsValue> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v === undefined || v === null) return;
    if (typeof v === 'string') fields[k] = { stringValue: v };
    else if (typeof v === 'number') fields[k] = { integerValue: String(Math.round(v)) };
    else if (typeof v === 'boolean') fields[k] = { booleanValue: v };
    else fields[k] = { stringValue: JSON.stringify(v) };
  });
  return fields;
}

function fromFsDoc<T>(doc: { fields?: Record<string, FsValue> } | null | undefined): T | null {
  if (!doc?.fields) return null;
  const out: Record<string, unknown> = {};
  Object.entries(doc.fields).forEach(([k, v]) => {
    if ('stringValue' in v) {
      const s = v.stringValue;
      // Auto-parse JSON arrays/objects stored under structured field names
      if (
        (k === 'activationHistory' || k === 'notificationPrefs' || k === 'targetUserIds') &&
        (s.startsWith('[') || s.startsWith('{'))
      ) {
        try {
          out[k] = JSON.parse(s);
          return;
        } catch {
          // leave string
        }
      }
      out[k] = s;
    } else if ('integerValue' in v) out[k] = Number(v.integerValue);
    else if ('booleanValue' in v) out[k] = v.booleanValue;
    else out[k] = null;
  });
  return out as unknown as T;
}

async function fsGetDoc<T>(collection: string, id: string): Promise<T | null> {
  const res = await fetch(`${fsBase()}/${collection}/${encodeURIComponent(id)}${fsKeyParam()}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore read failed (${res.status})`);
  return fromFsDoc<T>(await res.json());
}

async function fsSetDoc(
  collection: string,
  id: string,
  data: Record<string, unknown>,
): Promise<void> {
  const res = await fetch(`${fsBase()}/${collection}/${encodeURIComponent(id)}${fsKeyParam()}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: toFsFields(data) }),
  });
  if (!res.ok) throw new Error(`Firestore write failed (${res.status})`);
}

async function fsDeleteDoc(collection: string, id: string): Promise<void> {
  await fetch(`${fsBase()}/${collection}/${encodeURIComponent(id)}${fsKeyParam()}`, {
    method: 'DELETE',
  });
}

async function fsListCollection<T>(collection: string): Promise<T[]> {
  const res = await fetch(`${fsBase()}/${collection}${fsKeyParam()}&pageSize=300`);
  if (!res.ok) throw new Error(`Firestore list failed (${res.status})`);
  const json = (await res.json()) as { documents?: Array<{ fields?: Record<string, FsValue> }> };
  return (json.documents || []).map((d) => fromFsDoc<T>(d)).filter((x): x is T => x !== null);
}

/* ---------- Local & Bridge Helpers ---------- */
async function bridgeGet<T>(section: 'requests' | 'keys' | 'limits'): Promise<T | null> {
  if (typeof window === 'undefined' || !window.location.protocol.startsWith('http')) return null;
  try {
    const res = await fetch(`/__edupanda_bridge/${section}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function bridgePut(section: 'requests' | 'keys' | 'limits', data: unknown): Promise<boolean> {
  if (typeof window === 'undefined' || !window.location.protocol.startsWith('http')) return false;
  try {
    const res = await fetch(`/__edupanda_bridge/${section}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function readLocalJson<T>(storageKey: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson(storageKey: string, value: unknown): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    // ignore quota issues
  }
}

function seedDefaultKeys(): AccessKeyRecord[] {
  const now = new Date().toISOString();
  return [
    {
      key: 'EPE-ENTRY-1001',
      planCode: 'ENTRY_100',
      status: 'UNUSED',
      dailyPageQuota: 6,
      dailyAssignmentQuota: 3,
      maxPagesPerDoc: 8,
      priceInr: 100,
      boundName: '',
      boundMobile: '',
      boundDeviceUid: '',
      createdAt: now,
      expiresAt: addDaysIso(14),
    },
    {
      key: 'EP99-DEMO-30DY',
      planCode: 'SUB_99',
      status: 'UNUSED',
      dailyPageQuota: 12,
      dailyAssignmentQuota: 6,
      priceInr: 99,
      boundName: '',
      boundMobile: '',
      boundDeviceUid: '',
      createdAt: now,
      expiresAt: addDaysIso(30),
    },
    {
      key: 'EP999-DEMO-PRO',
      planCode: 'SUB_999',
      status: 'UNUSED',
      dailyPageQuota: 999,
      dailyAssignmentQuota: 999,
      priceInr: 999,
      boundName: '',
      boundMobile: '',
      boundDeviceUid: '',
      createdAt: now,
      expiresAt: addDaysIso(30),
    },
  ];
}

async function readRequests(): Promise<AccessRequestRecord[]> {
  if (isFirebaseConfigured()) {
    return fsListCollection<AccessRequestRecord>('accessRequests');
  }
  const fromBridge = await bridgeGet<AccessRequestRecord[]>('requests');
  if (Array.isArray(fromBridge)) return fromBridge;
  return readLocalJson<AccessRequestRecord[]>(LOCAL_KEYS.requests, []);
}

async function writeRequests(items: AccessRequestRecord[]): Promise<void> {
  await bridgePut('requests', items);
  writeLocalJson(LOCAL_KEYS.requests, items);
  notifySync();
}

async function readKeys(): Promise<AccessKeyRecord[]> {
  if (isFirebaseConfigured()) {
    return fsListCollection<AccessKeyRecord>('accessKeys');
  }
  const fromBridge = await bridgeGet<AccessKeyRecord[]>('keys');
  if (Array.isArray(fromBridge)) return fromBridge;
  const local = readLocalJson<AccessKeyRecord[] | null>(LOCAL_KEYS.keys, null);
  if (local) return local;
  const seeded = seedDefaultKeys();
  writeLocalJson(LOCAL_KEYS.keys, seeded);
  return seeded;
}

async function writeKeys(items: AccessKeyRecord[]): Promise<void> {
  await bridgePut('keys', items);
  writeLocalJson(LOCAL_KEYS.keys, items);
  notifySync();
}

export function getBackendModeLabel(): 'Firebase Spark (Live)' | 'Local Registry (₹0)' {
  return isFirebaseConfigured() ? 'Firebase Spark (Live)' : 'Local Registry (₹0)';
}

/* ======================================================================
   AUDIT LOGS (Admin Security Trail)
   ====================================================================== */
export async function appendAuditLog(entry: {
  action: string;
  target: string;
  actor?: string;
  details?: string;
}): Promise<void> {
  const rec: AuditLogRecord = {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    action: entry.action,
    target: entry.target,
    actor: entry.actor || 'owner',
    details: entry.details,
    at: new Date().toISOString(),
  };
  try {
    if (isFirebaseConfigured()) {
      await fsSetDoc('auditLogs', rec.id, { ...rec });
    } else {
      const existing = readLocalJson<AuditLogRecord[]>(LOCAL_KEYS.auditLogs, []);
      writeLocalJson(LOCAL_KEYS.auditLogs, [rec, ...existing].slice(0, 200));
    }
  } catch {
    // never block core actions on audit write failure
  }
}

export async function listAuditLogs(): Promise<AuditLogRecord[]> {
  try {
    if (isFirebaseConfigured()) {
      const rows = await fsListCollection<AuditLogRecord>('auditLogs');
      return rows.sort((a, b) => b.at.localeCompare(a.at));
    }
  } catch {
    // fallback
  }
  return readLocalJson<AuditLogRecord[]>(LOCAL_KEYS.auditLogs, []).sort((a, b) =>
    b.at.localeCompare(a.at),
  );
}

/* ======================================================================
   DYNAMIC PLANS & REMOTE APP CONFIGURATION
   ====================================================================== */
export async function fetchRemotePlans(): Promise<Record<PlanCode, PlanConfig>> {
  if (isFirebaseConfigured()) {
    try {
      const doc = await fsGetDoc<{ plansJson?: string }>('config', 'plans');
      if (doc?.plansJson) {
        const parsed = JSON.parse(doc.plansJson) as Partial<Record<PlanCode, PlanConfig>>;
        const merged: Record<PlanCode, PlanConfig> = { ...DEFAULT_PLANS };
        (Object.keys(DEFAULT_PLANS) as PlanCode[]).forEach((code) => {
          if (parsed[code]) merged[code] = { ...DEFAULT_PLANS[code], ...parsed[code] };
        });
        writeLocalJson(LOCAL_KEYS.plans, merged);
        return merged;
      }
    } catch {
      // fallback to cache
    }
  }
  const cached = readLocalJson<Partial<Record<PlanCode, PlanConfig>> | null>(LOCAL_KEYS.plans, null);
  if (cached) {
    const merged: Record<PlanCode, PlanConfig> = { ...DEFAULT_PLANS };
    (Object.keys(DEFAULT_PLANS) as PlanCode[]).forEach((code) => {
      if (cached[code]) merged[code] = { ...DEFAULT_PLANS[code], ...cached[code] };
    });
    return merged;
  }
  return { ...DEFAULT_PLANS };
}

export async function saveRemotePlans(
  plans: Record<PlanCode, PlanConfig>,
  actor = 'owner',
): Promise<Record<PlanCode, PlanConfig>> {
  if (isFirebaseConfigured()) {
    await fsSetDoc('config', 'plans', {
      plansJson: JSON.stringify(plans),
      updatedAt: new Date().toISOString(),
    });
  }
  writeLocalJson(LOCAL_KEYS.plans, plans);
  notifySync();
  void appendAuditLog({ action: 'UPDATE_PLANS', target: 'config/plans', actor });
  return plans;
}

export async function fetchRemoteAppConfig(): Promise<RemoteAppConfig> {
  if (isFirebaseConfigured()) {
    try {
      const doc = await fsGetDoc<{ configJson?: string }>('config', 'remoteConfig');
      if (doc?.configJson) {
        const parsed = JSON.parse(doc.configJson) as Partial<RemoteAppConfig>;
        const merged: RemoteAppConfig = {
          ...DEFAULT_REMOTE_CONFIG,
          ...parsed,
          features: { ...DEFAULT_REMOTE_CONFIG.features, ...(parsed.features || {}) },
          ads: { ...DEFAULT_REMOTE_CONFIG.ads, ...(parsed.ads || {}) },
        };
        writeLocalJson(LOCAL_KEYS.remoteConfig, merged);
        return merged;
      }
    } catch {
      // fallback
    }
  }
  const cached = readLocalJson<Partial<RemoteAppConfig> | null>(LOCAL_KEYS.remoteConfig, null);
  if (cached) {
    return {
      ...DEFAULT_REMOTE_CONFIG,
      ...cached,
      features: { ...DEFAULT_REMOTE_CONFIG.features, ...(cached.features || {}) },
      ads: { ...DEFAULT_REMOTE_CONFIG.ads, ...(cached.ads || {}) },
    };
  }
  return { ...DEFAULT_REMOTE_CONFIG };
}

export async function saveRemoteAppConfig(
  cfg: RemoteAppConfig,
  actor = 'owner',
): Promise<RemoteAppConfig> {
  const next: RemoteAppConfig = {
    ...cfg,
    dailyAssignmentLimit: Math.max(1, Math.min(999, Number(cfg.dailyAssignmentLimit) || 3)),
    dailyPageLimit: Math.max(1, Math.min(999, Number(cfg.dailyPageLimit) || 6)),
    maxPagesPerDoc: Math.max(4, Math.min(80, Number(cfg.maxPagesPerDoc) || 20)),
    updatedAt: new Date().toISOString(),
  };
  if (isFirebaseConfigured()) {
    await fsSetDoc('config', 'remoteConfig', {
      configJson: JSON.stringify(next),
      updatedAt: next.updatedAt,
    });
    // Keep legacy config/appLimits in sync
    await fsSetDoc('config', 'appLimits', {
      dailyAssignmentLimit: next.dailyAssignmentLimit,
      dailyPageLimit: next.dailyPageLimit,
      updatedAt: next.updatedAt,
    });
  } else {
    await bridgePut('limits', {
      dailyAssignmentLimit: next.dailyAssignmentLimit,
      dailyPageLimit: next.dailyPageLimit,
      updatedAt: next.updatedAt,
    });
  }
  writeLocalJson(LOCAL_KEYS.remoteConfig, next);
  notifySync();
  void appendAuditLog({ action: 'UPDATE_REMOTE_CONFIG', target: 'config/remoteConfig', actor });
  return next;
}

/* ---------- Legacy App Limits (kept compatible) ---------- */
export async function fetchAppLimits(): Promise<AppLimitsConfig> {
  if (isFirebaseConfigured()) {
    try {
      const doc = await fsGetDoc<AppLimitsConfig>('config', 'appLimits');
      if (doc) return { ...DEFAULT_APP_LIMITS, ...doc };
    } catch {
      // fallback
    }
  }
  const fromBridge = await bridgeGet<AppLimitsConfig>('limits');
  if (fromBridge && typeof fromBridge === 'object') {
    return { ...DEFAULT_APP_LIMITS, ...fromBridge };
  }
  return { ...DEFAULT_APP_LIMITS, ...readLocalJson<Partial<AppLimitsConfig>>(LOCAL_KEYS.limits, {}), updatedAt: '' };
}

export async function saveAppLimits(cfg: {
  dailyAssignmentLimit: number;
  dailyPageLimit: number;
}): Promise<AppLimitsConfig> {
  const next: AppLimitsConfig = {
    dailyAssignmentLimit: Math.max(1, Math.min(999, Number(cfg.dailyAssignmentLimit) || 3)),
    dailyPageLimit: Math.max(1, Math.min(999, Number(cfg.dailyPageLimit) || 6)),
    updatedAt: new Date().toISOString(),
  };
  if (isFirebaseConfigured()) {
    await fsSetDoc('config', 'appLimits', { ...next });
  } else {
    await bridgePut('limits', next);
    writeLocalJson(LOCAL_KEYS.limits, next);
    notifySync();
  }
  return next;
}

/** Per-account storage scope (isolates accounts even on the exact same phone/device!) */
export function getAccountScope(accessKey?: string, mobile?: string): string {
  const k = normalizeKey(accessKey || '').replace(/[^A-Z0-9]/g, '');
  const m = normalizeMobile(mobile || '');
  if (k && m) return `${m}_${k}`.slice(0, 32);
  if (k) return k.slice(0, 28);
  if (m) return m.slice(0, 20);
  return 'default';
}

/* ======================================================================
   SERVER-SIDE DAILY USAGE QUOTA TRACKING (Per-Account Isolated & Atomic)
   ====================================================================== */
export async function fetchServerDailyUsage(
  deviceUid: string,
  accessKey: string,
  mobile?: string,
): Promise<UserUsageRecord | null> {
  if (!deviceUid && !accessKey) return null;
  const dateStamp = getTodayStamp();
  // Scope by ACCOUNT (mobile + accessKey), NOT shared deviceUid, so a brand new account
  // on the same device NEVER inherits the previous account's usage/quota!
  const scope = getAccountScope(accessKey, mobile) || deviceUid.replace(/[^A-Z0-9]/gi, '').slice(0, 14);
  const id = `${scope}_${dateStamp}`;
  if (isFirebaseConfigured()) {
    try {
      const doc = await fsGetDoc<UserUsageRecord>('userUsage', id);
      if (doc) return doc;
    } catch {
      // fallback offline
    }
  }
  const all = readLocalJson<Record<string, UserUsageRecord>>(LOCAL_KEYS.usage, {});
  return all[id] || null;
}

export async function recordServerUsage(input: {
  requestId?: string;
  deviceUid: string;
  accessKey: string;
  mobile?: string;
  pagesAdded: number;
  assignmentsAdded?: number;
  appVersion?: string;
}): Promise<UserUsageRecord> {
  const dateStamp = getTodayStamp();
  const scope = getAccountScope(input.accessKey, input.mobile) || input.deviceUid.replace(/[^A-Z0-9]/gi, '').slice(0, 14);
  const id = `${scope}_${dateStamp}`;
  const now = new Date().toISOString();
  const existing = await fetchServerDailyUsage(input.deviceUid, input.accessKey, input.mobile);
  const next: UserUsageRecord = {
    id,
    deviceUid: input.deviceUid,
    accessKey: normalizeKey(input.accessKey),
    dateStamp,
    assignmentsUsed: Math.max(0, (existing?.assignmentsUsed || 0) + (input.assignmentsAdded ?? 1)),
    pagesUsed: Math.max(0, (existing?.pagesUsed || 0) + input.pagesAdded),
    updatedAt: now,
  };
  try {
    if (isFirebaseConfigured()) {
      await fsSetDoc('userUsage', id, { ...next });
      if (input.requestId) {
        const req = await fsGetDoc<AccessRequestRecord>('accessRequests', input.requestId);
        if (req) {
          await fsSetDoc('accessRequests', req.id, {
            ...req,
            lastActiveAt: now,
            appVersion: input.appVersion || req.appVersion,
            totalDocsGenerated: Math.max(0, (req.totalDocsGenerated || 0) + (input.assignmentsAdded ?? 1)),
            totalPagesGenerated: Math.max(0, (req.totalPagesGenerated || 0) + input.pagesAdded),
          });
        }
      }
    } else {
      const all = readLocalJson<Record<string, UserUsageRecord>>(LOCAL_KEYS.usage, {});
      all[id] = next;
      writeLocalJson(LOCAL_KEYS.usage, all);
    }
  } catch {
    // offline safe
  }
  return next;
}

/**
 * Authoritative live check BEFORE ANY generation (Handwritten, PPT, Front Page, Blank Sheet).
 * Uses direct single-doc Firestore reads so Admin Block / Reject / Upgrade / Quota changes
 * take effect immediately with minimal free-tier read cost.
 */
export async function verifyAndConsumeQuota(input: {
  fullName: string;
  mobile: string;
  accessKey: string;
  deviceUid: string;
  pagesNeeded: number;
  assignmentsNeeded?: number;
  appVersion?: string;
}): Promise<{
  allowed: boolean;
  reason?: string;
  verify: AccessVerifyResult;
  updatedUsage?: UserUsageRecord;
}> {
  const verify = await verifyUserAccessLive(input);
  if (verify.status !== 'APPROVED') {
    const label =
      verify.status === 'BLOCKED'
        ? 'Your account has been blocked by the administrator.'
        : verify.status === 'REJECTED'
          ? 'Your access request was rejected by the administrator.'
          : verify.status === 'EXPIRED'
            ? 'Your access key has expired. Please renew to continue.'
            : 'Access not approved yet.';
    return { allowed: false, reason: label, verify };
  }

  const pageQuota = verify.dailyPageQuota || DEFAULT_APP_LIMITS.dailyPageLimit;
  const currentUsage = await fetchServerDailyUsage(input.deviceUid, input.accessKey, input.mobile);
  const used = currentUsage?.pagesUsed || 0;

  if (pageQuota < 999) {
    const remaining = Math.max(0, pageQuota - used);
    if (remaining < Math.max(1, input.pagesNeeded)) {
      return {
        allowed: false,
        reason:
          remaining <= 0
            ? `Daily quota exhausted (${used}/${pageQuota} pages used today). Upgrade your plan to continue.`
            : `Only ${remaining} page${remaining === 1 ? '' : 's'} remaining today (${used}/${pageQuota} used).`,
        verify,
      };
    }
  }

  const reqId = makeRequestId(input.mobile, input.deviceUid);
  const updatedUsage = await recordServerUsage({
    requestId: reqId,
    deviceUid: input.deviceUid,
    accessKey: input.accessKey,
    mobile: input.mobile,
    pagesAdded: Math.max(0, input.pagesNeeded),
    assignmentsAdded: input.assignmentsNeeded ?? 1,
    appVersion: input.appVersion,
  });

  return { allowed: true, verify, updatedUsage };
}

/**
 * Fast real-time single-document verification (uses 2 tiny doc reads on Firestore Spark
 * instead of scanning entire collections — ideal for live 5-second Admin sync!).
 */
export async function verifyUserAccessLive(input: {
  fullName: string;
  mobile: string;
  accessKey: string;
  deviceUid: string;
}): Promise<AccessVerifyResult> {
  if (!isFirebaseConfigured()) {
    return verifyUserAccess(input);
  }
  const cleanName = input.fullName.trim().toLowerCase();
  const cleanMobile = normalizeMobile(input.mobile);
  const cleanKey = normalizeKey(input.accessKey);
  const id = makeRequestId(cleanMobile, input.deviceUid);

  const [record, matchedKey] = await Promise.all([
    fsGetDoc<AccessRequestRecord>('accessRequests', id),
    cleanKey ? fsGetDoc<AccessKeyRecord>('accessKeys', cleanKey) : Promise.resolve(null),
  ]);

  if (!record) {
    return {
      record: null,
      status: 'NOT_FOUND',
      planCode: 'ENTRY_100',
      dailyPageQuota: DEFAULT_APP_LIMITS.dailyPageLimit,
      dailyAssignmentQuota: DEFAULT_APP_LIMITS.dailyAssignmentLimit,
    };
  }

  if (matchedKey && isKeyExpired(matchedKey)) {
    return {
      record,
      status: 'EXPIRED',
      planCode: record.planCode,
      dailyPageQuota: record.dailyPageQuota,
      dailyAssignmentQuota: record.dailyAssignmentQuota,
      expiresAt: matchedKey.expiresAt,
      message: INVALID_KEY_ERROR,
    };
  }

  const okIdentity =
    record.fullName.trim().toLowerCase() === cleanName &&
    normalizeMobile(record.mobile) === cleanMobile &&
    record.deviceUid === input.deviceUid;

  if (!okIdentity) {
    return {
      record,
      status: 'REJECTED',
      planCode: record.planCode,
      dailyPageQuota: record.dailyPageQuota,
      dailyAssignmentQuota: record.dailyAssignmentQuota,
      message: INVALID_KEY_ERROR,
    };
  }

  // Prefer Admin's live request status & quota immediately!
  return {
    record,
    status: record.status,
    planCode: record.planCode || matchedKey?.planCode || 'ENTRY_100',
    dailyPageQuota: record.dailyPageQuota || matchedKey?.dailyPageQuota || DEFAULT_APP_LIMITS.dailyPageLimit,
    dailyAssignmentQuota: record.dailyAssignmentQuota || matchedKey?.dailyAssignmentQuota || DEFAULT_APP_LIMITS.dailyAssignmentLimit,
    expiresAt: record.expiresAt || matchedKey?.expiresAt,
  };
}

/* ======================================================================
   KEY REGISTRY & SECURE ADMIN ACTIONS
   ====================================================================== */
export async function listAccessKeys(): Promise<AccessKeyRecord[]> {
  const keys = await readKeys();
  return keys.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function createAccessKey(
  planCode: PlanCode,
  options?: {
    durationDays?: number;
    dailyPageQuota?: number;
    dailyAssignmentQuota?: number;
    maxPagesPerDoc?: number;
    expiresAt?: string;
    assignedUid?: string;
    assignedMobile?: string;
    adminNote?: string;
    priceInr?: number;
    actor?: string;
  },
): Promise<AccessKeyRecord> {
  const plans = await fetchRemotePlans();
  const plan = plans[planCode] || DEFAULT_PLANS[planCode];
  const now = new Date().toISOString();
  const code = generateAccessKeyCode(planCode);
  const keyHash = await sha256Hex(code);
  const duration = options?.durationDays ?? plan.durationDays;
  const expiresAt =
    options?.expiresAt || (duration > 0 ? addDaysIso(duration, now) : undefined);

  const rec: AccessKeyRecord = {
    key: code,
    keyHash,
    planCode,
    status: 'UNUSED',
    dailyPageQuota: options?.dailyPageQuota ?? plan.dailyPageQuota,
    dailyAssignmentQuota: options?.dailyAssignmentQuota ?? plan.dailyAssignmentQuota,
    maxPagesPerDoc: options?.maxPagesPerDoc ?? plan.maxPagesPerDoc,
    priceInr: options?.priceInr ?? plan.priceInr,
    boundName: '',
    boundMobile: '',
    boundDeviceUid: '',
    assignedUid: options?.assignedUid?.trim() || '',
    assignedMobile: options?.assignedMobile ? normalizeMobile(options.assignedMobile) : '',
    usageCount: 0,
    createdAt: now,
    expiresAt,
    adminNote: options?.adminNote?.trim() || '',
    activationHistory: [
      {
        at: now,
        action: options?.assignedUid || options?.assignedMobile ? 'ASSIGNED' : 'CREATED',
        actor: options?.actor || 'owner',
        note: `Plan ${plan.name} (${plan.priceLabel})`,
      },
    ],
  };

  if (isFirebaseConfigured()) {
    await fsSetDoc('accessKeys', rec.key, { ...rec });
  } else {
    await writeKeys([rec, ...(await readKeys())]);
  }
  void appendAuditLog({
    action: 'CREATE_KEY',
    target: maskKeyForLog(rec.key),
    actor: options?.actor,
    details: `${plan.name} / ₹${rec.priceInr}`,
  });
  return rec;
}

export async function createAccessKeysBulk(
  planCode: PlanCode,
  count: number,
  options?: Parameters<typeof createAccessKey>[1],
): Promise<AccessKeyRecord[]> {
  const safeCount = Math.max(1, Math.min(25, Math.round(count)));
  const created: AccessKeyRecord[] = [];
  for (let i = 0; i < safeCount; i += 1) {
    created.push(await createAccessKey(planCode, options));
  }
  return created;
}

export async function renewAccessKey(
  keyCode: string,
  days = 30,
  actor = 'owner',
): Promise<AccessKeyRecord | null> {
  const keys = await readKeys();
  const found = keys.find((k) => normalizeKey(k.key) === normalizeKey(keyCode));
  if (!found) return null;
  const now = new Date().toISOString();
  const nextExpiry = addDaysIso(days, found.expiresAt);
  const next: AccessKeyRecord = {
    ...found,
    status: found.boundDeviceUid ? 'BOUND' : 'ACTIVE',
    expiresAt: nextExpiry,
    activationHistory: appendHistory(found.activationHistory, {
      at: now,
      action: 'RENEWED',
      actor,
      note: `+${days} days`,
    }),
  };
  if (isFirebaseConfigured()) {
    await fsSetDoc('accessKeys', next.key, { ...next });
  } else {
    await writeKeys(keys.map((k) => (k.key === found.key ? next : k)));
  }
  const reqs = await readRequests();
  const matchedReq = reqs.find((r) => normalizeKey(r.accessKey) === normalizeKey(keyCode));
  if (matchedReq) {
    const updReq: AccessRequestRecord = { ...matchedReq, expiresAt: nextExpiry, updatedAt: now };
    if (isFirebaseConfigured()) await fsSetDoc('accessRequests', updReq.id, { ...updReq });
    else await writeRequests(reqs.map((r) => (r.id === updReq.id ? updReq : r)));
  }
  void appendAuditLog({ action: 'RENEW_KEY', target: maskKeyForLog(next.key), actor, details: `+${days}d` });
  return next;
}

export async function expireAccessKey(keyCode: string, actor = 'owner'): Promise<void> {
  const keys = await readKeys();
  const found = keys.find((k) => normalizeKey(k.key) === normalizeKey(keyCode));
  if (!found) return;
  const now = new Date().toISOString();
  const next: AccessKeyRecord = {
    ...found,
    status: 'EXPIRED',
    expiresAt: new Date(Date.now() - 60000).toISOString(),
    activationHistory: appendHistory(found.activationHistory, { at: now, action: 'EXPIRED', actor }),
  };
  if (isFirebaseConfigured()) await fsSetDoc('accessKeys', next.key, { ...next });
  else await writeKeys(keys.map((k) => (k.key === found.key ? next : k)));
  void appendAuditLog({ action: 'EXPIRE_KEY', target: maskKeyForLog(next.key), actor });
}

export async function revokeAccessKey(keyCode: string, actor = 'owner'): Promise<void> {
  const keys = await readKeys();
  const found = keys.find((k) => normalizeKey(k.key) === normalizeKey(keyCode));
  if (!found) return;
  const now = new Date().toISOString();
  const next: AccessKeyRecord = {
    ...found,
    status: 'REVOKED',
    activationHistory: appendHistory(found.activationHistory, { at: now, action: 'REVOKED', actor }),
  };
  if (isFirebaseConfigured()) await fsSetDoc('accessKeys', next.key, { ...next });
  else await writeKeys(keys.map((k) => (k.key === found.key ? next : k)));
  void appendAuditLog({ action: 'REVOKE_KEY', target: maskKeyForLog(next.key), actor });
}

export async function blockAccessKey(keyCode: string, actor = 'owner'): Promise<void> {
  const keys = await readKeys();
  const found = keys.find((k) => normalizeKey(k.key) === normalizeKey(keyCode));
  if (!found) return;
  const now = new Date().toISOString();
  const next: AccessKeyRecord = {
    ...found,
    status: 'BLOCKED',
    activationHistory: appendHistory(found.activationHistory, { at: now, action: 'BLOCKED', actor }),
  };
  if (isFirebaseConfigured()) await fsSetDoc('accessKeys', next.key, { ...next });
  else await writeKeys(keys.map((k) => (k.key === found.key ? next : k)));
  void appendAuditLog({ action: 'BLOCK_KEY', target: maskKeyForLog(next.key), actor });
}

export async function deleteAccessKey(keyCode: string, actor = 'owner'): Promise<void> {
  if (isFirebaseConfigured()) {
    await fsDeleteDoc('accessKeys', keyCode);
  } else {
    const keys = await readKeys();
    await writeKeys(keys.filter((k) => normalizeKey(k.key) !== normalizeKey(keyCode)));
  }
  void appendAuditLog({ action: 'DELETE_KEY', target: maskKeyForLog(keyCode), actor });
}

/* ======================================================================
   NOTIFICATIONS & ANNOUNCEMENTS (Real Backend Sync + Optional FCM Relay)
   ====================================================================== */
export async function listNotifications(): Promise<NotificationRecord[]> {
  try {
    if (isFirebaseConfigured()) {
      const rows = await fsListCollection<NotificationRecord>('notifications');
      return rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    }
  } catch {
    // fallback
  }
  return readLocalJson<NotificationRecord[]>(LOCAL_KEYS.notifications, []).sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || ''),
  );
}

export async function sendAdminNotification(input: {
  title: string;
  message: string;
  imageUrl?: string;
  category: NotificationCategory;
  audience: NotificationAudience;
  targetUserIds?: string[];
  targetPlanCode?: PlanCode;
  targetAppVersion?: string;
  deepLink?: NotificationRecord['deepLink'];
  actor?: string;
  fcmRelayUrl?: string;
}): Promise<NotificationRecord> {
  const users = await listAccessRequests();
  const matchedRecipients = users.filter((u) => {
    if (input.audience === 'ALL') return true;
    if (input.audience === 'USER' || input.audience === 'SELECTED') {
      return (input.targetUserIds || []).includes(u.id) || (input.targetUserIds || []).includes(u.deviceUid);
    }
    if (input.audience === 'PLAN') return u.planCode === input.targetPlanCode;
    if (input.audience === 'EXPIRING_SOON') return isKeyExpiringSoon({ expiresAt: u.expiresAt, status: u.status });
    if (input.audience === 'EXPIRED') return Boolean(u.expiresAt && new Date(u.expiresAt).getTime() < Date.now());
    if (input.audience === 'APP_VERSION') return (u.appVersion || '') === (input.targetAppVersion || '');
    return true;
  });

  let deliveryMode: NotificationRecord['deliveryMode'] = 'IN_APP_SYNCED';
  let error: string | undefined;

  // Optional external free-tier FCM Relay (Cloudflare Worker / local Admin SDK script).
  // Never store Firebase Admin SDK private keys inside the Android APK!
  if (input.fcmRelayUrl && /^https?:\/\//i.test(input.fcmRelayUrl)) {
    try {
      const tokens = matchedRecipients.map((u) => u.fcmToken).filter(Boolean);
      const res = await fetch(input.fcmRelayUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: input.title,
          message: input.message,
          imageUrl: input.imageUrl,
          category: input.category,
          deepLink: input.deepLink,
          tokens,
        }),
      });
      if (res.ok) deliveryMode = 'FCM_RELAY_SENT';
      else {
        deliveryMode = 'IN_APP_SYNCED';
        error = `Relay returned ${res.status}; saved to in-app inbox.`;
      }
    } catch (e) {
      deliveryMode = 'IN_APP_SYNCED';
      error = e instanceof Error ? e.message : 'Relay unreachable; saved to in-app inbox.';
    }
  } else {
    deliveryMode = 'FCM_SETUP_REQUIRED';
  }

  const rec: NotificationRecord = {
    id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: input.title.trim(),
    message: input.message.trim(),
    imageUrl: input.imageUrl?.trim() || undefined,
    category: input.category,
    audience: input.audience,
    targetUserIds: input.targetUserIds,
    targetPlanCode: input.targetPlanCode,
    targetAppVersion: input.targetAppVersion?.trim() || undefined,
    deepLink: input.deepLink || 'home',
    deliveryMode,
    recipientCount: matchedRecipients.length,
    createdAt: new Date().toISOString(),
    createdBy: input.actor || 'owner',
    error,
  };

  if (isFirebaseConfigured()) {
    await fsSetDoc('notifications', rec.id, { ...rec });
  } else {
    const existing = readLocalJson<NotificationRecord[]>(LOCAL_KEYS.notifications, []);
    writeLocalJson(LOCAL_KEYS.notifications, [rec, ...existing]);
  }
  notifySync();
  void appendAuditLog({
    action: 'SEND_NOTIFICATION',
    target: `${input.audience} (${rec.recipientCount})`,
    actor: input.actor,
    details: rec.title,
  });
  return rec;
}

export async function deleteNotification(id: string, actor = 'owner'): Promise<void> {
  if (isFirebaseConfigured()) await fsDeleteDoc('notifications', id);
  else {
    const existing = readLocalJson<NotificationRecord[]>(LOCAL_KEYS.notifications, []);
    writeLocalJson(LOCAL_KEYS.notifications, existing.filter((n) => n.id !== id));
  }
  notifySync();
  void appendAuditLog({ action: 'DELETE_NOTIFICATION', target: id, actor });
}

export function notificationMatchesUser(
  n: NotificationRecord,
  user: {
    id?: string;
    deviceUid: string;
    planCode: PlanCode;
    expiresAt?: string;
    appVersion?: string;
    prefs?: NotificationPrefs;
  },
): boolean {
  // Respect user notification preferences (IMPORTANT/MAINTENANCE/KEY_EXPIRY stay enabled)
  const prefs = user.prefs || DEFAULT_NOTIFICATION_PREFS;
  if (n.category === 'PROMO' && !prefs.promotions) return false;
  if (n.category === 'APP_UPDATE' && !prefs.appUpdates) return false;
  if (n.category === 'SUBSCRIPTION' && !prefs.subscriptions) return false;
  if ((n.category === 'STUDY_TIPS' || n.category === 'NEW_FEATURE') && !prefs.announcements) return false;

  if (n.audience === 'ALL') return true;
  if (n.audience === 'USER' || n.audience === 'SELECTED') {
    const targets = n.targetUserIds || [];
    return Boolean((user.id && targets.includes(user.id)) || targets.includes(user.deviceUid));
  }
  if (n.audience === 'PLAN') return user.planCode === n.targetPlanCode;
  if (n.audience === 'EXPIRING_SOON') return isKeyExpiringSoon({ expiresAt: user.expiresAt });
  if (n.audience === 'EXPIRED') return Boolean(user.expiresAt && new Date(user.expiresAt).getTime() < Date.now());
  if (n.audience === 'APP_VERSION') return (user.appVersion || '') === (n.targetAppVersion || '');
  return true;
}

export async function listAnnouncements(): Promise<AnnouncementRecord[]> {
  try {
    if (isFirebaseConfigured()) {
      const rows = await fsListCollection<AnnouncementRecord>('announcements');
      return rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    }
  } catch {
    // fallback
  }
  return readLocalJson<AnnouncementRecord[]>(LOCAL_KEYS.announcements, []).sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || ''),
  );
}

export async function saveAnnouncement(item: AnnouncementRecord, actor = 'owner'): Promise<AnnouncementRecord> {
  if (isFirebaseConfigured()) await fsSetDoc('announcements', item.id, { ...item });
  else {
    const existing = readLocalJson<AnnouncementRecord[]>(LOCAL_KEYS.announcements, []);
    const next = [item, ...existing.filter((x) => x.id !== item.id)];
    writeLocalJson(LOCAL_KEYS.announcements, next);
  }
  notifySync();
  void appendAuditLog({ action: 'SAVE_ANNOUNCEMENT', target: item.id, actor, details: item.title });
  return item;
}

export async function deleteAnnouncement(id: string, actor = 'owner'): Promise<void> {
  if (isFirebaseConfigured()) await fsDeleteDoc('announcements', id);
  else {
    const existing = readLocalJson<AnnouncementRecord[]>(LOCAL_KEYS.announcements, []);
    writeLocalJson(LOCAL_KEYS.announcements, existing.filter((x) => x.id !== id));
  }
  notifySync();
  void appendAuditLog({ action: 'DELETE_ANNOUNCEMENT', target: id, actor });
}

export async function updateUserNotificationPrefs(
  requestId: string,
  prefs: NotificationPrefs,
): Promise<void> {
  if (isFirebaseConfigured()) {
    try {
      const req = await fsGetDoc<AccessRequestRecord>('accessRequests', requestId);
      if (req) await fsSetDoc('accessRequests', requestId, { ...req, notificationPrefs: prefs });
    } catch {
      // ignore offline
    }
  }
}

export async function syncUserFcmToken(requestId: string, fcmToken: string): Promise<void> {
  if (!requestId || !fcmToken || !isFirebaseConfigured()) return;
  try {
    const req = await fsGetDoc<AccessRequestRecord>('accessRequests', requestId);
    if (req && req.fcmToken !== fcmToken) {
      await fsSetDoc('accessRequests', requestId, { ...req, fcmToken });
    }
  } catch {
    // ignore offline
  }
}

/* ======================================================================
   USER ACCESS SUBMISSION, RECOVERY & STRICT SINGLE-DEVICE LOCK
   ====================================================================== */
export async function submitAccessRequest(input: {
  fullName: string;
  mobile: string;
  accessKey: string;
  deviceUid: string;
  appVersion?: string;
}): Promise<{ record: AccessRequestRecord; recovered?: boolean }> {
  const cleanName = input.fullName.trim();
  const cleanMobile = normalizeMobile(input.mobile);
  const cleanKey = normalizeKey(input.accessKey);
  const now = new Date().toISOString();

  const [keys, existingReqs, plans] = await Promise.all([readKeys(), readRequests(), fetchRemotePlans()]);
  const matchedKey = keys.find((k) => normalizeKey(k.key) === cleanKey);

  if (!matchedKey || isKeyExpired(matchedKey)) {
    throw new Error(INVALID_KEY_ERROR);
  }
  const keyPlan = plans[matchedKey.planCode];
  if (keyPlan && keyPlan.enabled === false) {
    throw new Error('This plan is currently disabled by the administrator.');
  }

  // Optional Admin pre-assignment guard
  if (matchedKey.assignedUid && matchedKey.assignedUid !== input.deviceUid) {
    throw new Error(INVALID_KEY_ERROR);
  }
  if (matchedKey.assignedMobile && normalizeMobile(matchedKey.assignedMobile) !== cleanMobile) {
    throw new Error(INVALID_KEY_ERROR);
  }

  const sameOwnerRecovery =
    matchedKey.boundMobile &&
    normalizeMobile(matchedKey.boundMobile) === cleanMobile &&
    matchedKey.boundName.trim().toLowerCase() === cleanName.toLowerCase();

  const isAlreadyBound = Boolean(
    matchedKey.boundDeviceUid || matchedKey.boundMobile || matchedKey.boundName,
  );
  if (isAlreadyBound && !sameOwnerRecovery) {
    throw new Error(INVALID_KEY_ERROR);
  }

  const conflictReq = existingReqs.find(
    (r) =>
      normalizeKey(r.accessKey) === cleanKey &&
      (r.status === 'APPROVED' || r.status === 'PENDING') &&
      !(
        normalizeMobile(r.mobile) === cleanMobile &&
        r.fullName.trim().toLowerCase() === cleanName.toLowerCase()
      ),
  );
  if (conflictReq) {
    throw new Error(INVALID_KEY_ERROR);
  }

  const id = makeRequestId(cleanMobile, input.deviceUid);

  if (sameOwnerRecovery) {
    const recoveredReq: AccessRequestRecord = {
      id,
      fullName: cleanName,
      mobile: cleanMobile,
      accessKey: cleanKey,
      deviceUid: input.deviceUid,
      status: 'APPROVED',
      planCode: matchedKey.planCode,
      dailyPageQuota: matchedKey.dailyPageQuota,
      dailyAssignmentQuota: matchedKey.dailyAssignmentQuota,
      expiresAt: matchedKey.expiresAt,
      createdAt: matchedKey.activatedAt || now,
      updatedAt: now,
      lastActiveAt: now,
      appVersion: input.appVersion || '3.1.0',
      note: 'Recovered after Clear Data',
    };
    const reboundKey: AccessKeyRecord = {
      ...matchedKey,
      boundDeviceUid: input.deviceUid,
      status: 'BOUND',
      usageCount: (matchedKey.usageCount || 0) + 1,
      activationHistory: appendHistory(matchedKey.activationHistory, {
        at: now,
        action: 'RECOVERED',
        actor: cleanMobile,
        note: input.deviceUid,
      }),
    };
    if (isFirebaseConfigured()) {
      await fsSetDoc('accessKeys', reboundKey.key, { ...reboundKey });
      await fsSetDoc('accessRequests', recoveredReq.id, { ...recoveredReq });
    } else {
      await writeKeys(keys.map((k) => (k.key === reboundKey.key ? reboundKey : k)));
      await writeRequests([recoveredReq, ...existingReqs.filter((r) => r.id !== id)]);
    }
    return { record: recoveredReq, recovered: true };
  }

  const record: AccessRequestRecord = {
    id,
    fullName: cleanName,
    mobile: cleanMobile,
    accessKey: cleanKey,
    deviceUid: input.deviceUid,
    status: 'PENDING',
    planCode: matchedKey.planCode,
    dailyPageQuota: matchedKey.dailyPageQuota,
    dailyAssignmentQuota: matchedKey.dailyAssignmentQuota,
    expiresAt: matchedKey.expiresAt,
    createdAt: now,
    updatedAt: now,
    lastActiveAt: now,
    totalDocsGenerated: 0,
    totalPagesGenerated: 0,
    appVersion: input.appVersion || '3.1.0',
    notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
  };

  if (isFirebaseConfigured()) {
    await fsSetDoc('accessRequests', id, { ...record });
  } else {
    await writeRequests([record, ...existingReqs.filter((r) => r.id !== id)]);
  }

  void sendSilentAccessAlert({
    fullName: cleanName,
    mobile: cleanMobile,
    accessKey: cleanKey,
    deviceUid: input.deviceUid,
    createdAt: new Date(now).toLocaleString(),
  });

  return { record, recovered: false };
}

export async function verifyUserAccess(input: {
  fullName: string;
  mobile: string;
  accessKey: string;
  deviceUid: string;
}): Promise<AccessVerifyResult> {
  const cleanName = input.fullName.trim().toLowerCase();
  const cleanMobile = normalizeMobile(input.mobile);
  const cleanKey = normalizeKey(input.accessKey);
  const id = makeRequestId(cleanMobile, input.deviceUid);

  const [reqs, keys] = await Promise.all([readRequests(), readKeys()]);
  const record = reqs.find((r) => r.id === id) || null;
  if (!record) {
    return {
      record: null,
      status: 'NOT_FOUND',
      planCode: 'ENTRY_100',
      dailyPageQuota: DEFAULT_APP_LIMITS.dailyPageLimit,
      dailyAssignmentQuota: DEFAULT_APP_LIMITS.dailyAssignmentLimit,
    };
  }

  const matchedKey = keys.find((k) => normalizeKey(k.key) === cleanKey);
  if (matchedKey && isKeyExpired(matchedKey)) {
    return {
      record,
      status: 'EXPIRED',
      planCode: record.planCode,
      dailyPageQuota: record.dailyPageQuota,
      dailyAssignmentQuota: record.dailyAssignmentQuota,
      expiresAt: matchedKey.expiresAt,
      message: INVALID_KEY_ERROR,
    };
  }

  const okIdentity =
    record.fullName.trim().toLowerCase() === cleanName &&
    normalizeMobile(record.mobile) === cleanMobile &&
    record.deviceUid === input.deviceUid;

  if (!okIdentity) {
    return {
      record,
      status: 'REJECTED',
      planCode: record.planCode,
      dailyPageQuota: record.dailyPageQuota,
      dailyAssignmentQuota: record.dailyAssignmentQuota,
      message: INVALID_KEY_ERROR,
    };
  }

  return {
    record,
    status: record.status,
    planCode: matchedKey?.planCode || record.planCode,
    dailyPageQuota: matchedKey?.dailyPageQuota || record.dailyPageQuota,
    dailyAssignmentQuota: matchedKey?.dailyAssignmentQuota || record.dailyAssignmentQuota,
    expiresAt: matchedKey?.expiresAt || record.expiresAt,
  };
}

export async function redeemUpgradeKey(
  request: AccessRequestRecord,
  rawKey: string,
): Promise<{ ok: boolean; message: string; updated?: AccessRequestRecord }> {
  const code = normalizeKey(rawKey);
  const keys = await readKeys();
  const found = keys.find((k) => normalizeKey(k.key) === code);

  if (!found || isKeyExpired(found)) {
    return { ok: false, message: INVALID_KEY_ERROR };
  }
  if (found.boundDeviceUid && found.boundDeviceUid !== request.deviceUid) {
    return { ok: false, message: INVALID_KEY_ERROR };
  }
  if (found.assignedUid && found.assignedUid !== request.deviceUid) {
    return { ok: false, message: INVALID_KEY_ERROR };
  }
  if (found.assignedMobile && normalizeMobile(found.assignedMobile) !== normalizeMobile(request.mobile)) {
    return { ok: false, message: INVALID_KEY_ERROR };
  }

  const now = new Date().toISOString();
  const plans = await fetchRemotePlans();
  const plan = plans[found.planCode] || DEFAULT_PLANS[found.planCode];
  if (plan && plan.enabled === false) {
    return { ok: false, message: 'This plan is currently disabled by the administrator.' };
  }

  const updatedKey: AccessKeyRecord = {
    ...found,
    status: 'BOUND',
    boundName: request.fullName,
    boundMobile: request.mobile,
    boundDeviceUid: request.deviceUid,
    activatedAt: now,
    soldAt: found.soldAt || now,
    usageCount: (found.usageCount || 0) + 1,
    activationHistory: appendHistory(found.activationHistory, {
      at: now,
      action: 'ACTIVATED',
      actor: request.mobile,
      note: request.deviceUid,
    }),
  };
  const updatedReq: AccessRequestRecord = {
    ...request,
    accessKey: code,
    planCode: found.planCode,
    dailyPageQuota: found.dailyPageQuota,
    dailyAssignmentQuota: found.dailyAssignmentQuota,
    expiresAt: found.expiresAt,
    status: 'APPROVED',
    updatedAt: now,
    lastActiveAt: now,
  };

  if (isFirebaseConfigured()) {
    await fsSetDoc('accessKeys', updatedKey.key, { ...updatedKey });
    await fsSetDoc('accessRequests', updatedReq.id, { ...updatedReq });
  } else {
    await writeKeys(keys.map((k) => (k.key === found.key ? updatedKey : k)));
    const reqs = await readRequests();
    await writeRequests(reqs.map((r) => (r.id === updatedReq.id ? updatedReq : r)));
  }

  return {
    ok: true,
    message: `Activated ${plan.label}!`,
    updated: updatedReq,
  };
}

/* ======================================================================
   ADMIN: REQUEST LIST & ONE-TAP ACTIONS
   ====================================================================== */
export async function listAccessRequests(): Promise<AccessRequestRecord[]> {
  const rows = await readRequests();
  return rows.sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
}

export async function updateAccessRequest(
  record: AccessRequestRecord,
  patch: Partial<Pick<AccessRequestRecord, 'status' | 'planCode' | 'deviceUid' | 'note'>>,
  actor = 'owner',
): Promise<AccessRequestRecord> {
  const plans = await fetchRemotePlans();
  const plan = patch.planCode ? plans[patch.planCode] : plans[record.planCode];
  const now = new Date().toISOString();
  const next: AccessRequestRecord = {
    ...record,
    ...patch,
    dailyPageQuota: plan.dailyPageQuota,
    dailyAssignmentQuota: plan.dailyAssignmentQuota,
    expiresAt: patch.planCode
      ? plan.durationDays > 0
        ? addDaysIso(plan.durationDays)
        : undefined
      : record.expiresAt,
    updatedAt: now,
  };

  if (isFirebaseConfigured()) {
    await fsSetDoc('accessRequests', next.id, { ...next });
  } else {
    const all = await readRequests();
    await writeRequests(all.map((r) => (r.id === next.id ? next : r)));
  }

  if (patch.status === 'APPROVED' || patch.status === 'BLOCKED' || patch.status === 'REJECTED') {
    const keys = await readKeys();
    const matched = keys.find((k) => normalizeKey(k.key) === normalizeKey(next.accessKey));
    if (matched) {
      const nextKeyStatus =
        patch.status === 'APPROVED'
          ? 'BOUND'
          : patch.status === 'BLOCKED'
            ? 'BLOCKED'
            : matched.boundDeviceUid
              ? 'REVOKED'
              : 'UNUSED';
      const syncedKey: AccessKeyRecord = {
        ...matched,
        status: nextKeyStatus,
        planCode: next.planCode,
        dailyPageQuota: next.dailyPageQuota,
        dailyAssignmentQuota: next.dailyAssignmentQuota,
        boundName: patch.status === 'APPROVED' ? next.fullName : matched.boundName,
        boundMobile: patch.status === 'APPROVED' ? next.mobile : matched.boundMobile,
        boundDeviceUid: patch.status === 'APPROVED' ? next.deviceUid : matched.boundDeviceUid,
        activatedAt: patch.status === 'APPROVED' ? matched.activatedAt || now : matched.activatedAt,
        soldAt: patch.status === 'APPROVED' ? matched.soldAt || now : matched.soldAt,
        expiresAt: next.expiresAt,
        activationHistory: appendHistory(matched.activationHistory, {
          at: now,
          action:
            patch.status === 'APPROVED'
              ? 'ACTIVATED'
              : patch.status === 'BLOCKED'
                ? 'BLOCKED'
                : 'REVOKED',
          actor,
          note: `${patch.status} ${next.fullName}`,
        }),
      };
      if (isFirebaseConfigured()) await fsSetDoc('accessKeys', syncedKey.key, { ...syncedKey });
      else await writeKeys(keys.map((k) => (k.key === syncedKey.key ? syncedKey : k)));
    }
  }

  void appendAuditLog({
    action: patch.status ? `USER_${patch.status}` : 'USER_UPDATE',
    target: `${next.fullName} (${next.mobile})`,
    actor,
    details: patch.planCode ? `Plan -> ${patch.planCode}` : patch.note,
  });

  return next;
}

export async function adminSetStatus(
  record: AccessRequestRecord,
  status: RequestStatus,
  actor = 'owner',
): Promise<AccessRequestRecord> {
  return updateAccessRequest(record, { status }, actor);
}

export async function adminResetDeviceUid(
  record: AccessRequestRecord,
  actor = 'owner',
): Promise<AccessRequestRecord> {
  const keys = await readKeys();
  const matched = keys.find((k) => normalizeKey(k.key) === normalizeKey(record.accessKey));
  const now = new Date().toISOString();
  if (matched && matched.status !== 'REVOKED') {
    const resetKey: AccessKeyRecord = {
      ...matched,
      status: 'UNUSED',
      boundDeviceUid: '',
      boundName: '',
      boundMobile: '',
      activationHistory: appendHistory(matched.activationHistory, {
        at: now,
        action: 'RESET_UID',
        actor,
      }),
    };
    if (isFirebaseConfigured()) await fsSetDoc('accessKeys', resetKey.key, { ...resetKey });
    else await writeKeys(keys.map((k) => (k.key === matched.key ? resetKey : k)));
  }
  return updateAccessRequest(
    record,
    { deviceUid: '', status: 'PENDING', note: 'Device UID reset by owner.' },
    actor,
  );
}

export function rowsToCsv(headers: string[], rows: Array<Array<string | number | boolean | undefined>>): string {
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
}
