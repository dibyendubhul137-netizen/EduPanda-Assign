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
  AppLimitsConfig,
  PlanCode,
  RequestStatus,
} from './types';

/* ======================================================================
   SHARED REGISTRY CLIENT
   - Zero mandatory paid billing!
   - Uses Firebase Spark Firestore REST when enabled: true.
   - Uses Cross-Port Local Bridge during dev & localStorage offline fallback.
   ====================================================================== */

const LOCAL_KEYS = {
  requests: 'edupanda.registry.requests.v3',
  keys: 'edupanda.registry.keys.v3',
  limits: 'edupanda.registry.limits.v3',
} as const;

const CHANNEL_NAME = 'edupanda-registry-sync-v3';
export const INVALID_KEY_ERROR = 'Already in use / Invalid / Expired';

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

function normalizeMobile(raw: string): string {
  return raw.replace(/\D/g, '').slice(-12);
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
  if (rec.status === 'EXPIRED' || rec.status === 'REVOKED') return true;
  if (!rec.expiresAt) return false;
  return new Date(rec.expiresAt).getTime() < Date.now();
}

export function generateAccessKeyCode(planCode: PlanCode): string {
  const prefix = KEY_PLAN_CATALOG[planCode]?.prefix || 'EP';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const block = () =>
    Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `${prefix}-${block()}-${block()}`;
}

function makeRequestId(mobile: string, deviceUid: string): string {
  const m = normalizeMobile(mobile) || 'user';
  const d = deviceUid.replace(/[^A-Z0-9]/gi, '').slice(0, 12).toUpperCase();
  return `${m}_${d}`;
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

function toFsFields(obj: Record<string, string | number | boolean | undefined>): Record<string, FsValue> {
  const fields: Record<string, FsValue> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v === undefined) return;
    if (typeof v === 'string') fields[k] = { stringValue: v };
    else if (typeof v === 'number') fields[k] = { integerValue: String(Math.round(v)) };
    else if (typeof v === 'boolean') fields[k] = { booleanValue: v };
  });
  return fields;
}

function fromFsDoc<T>(doc: { fields?: Record<string, FsValue> } | null | undefined): T | null {
  if (!doc?.fields) return null;
  const out: Record<string, string | number | boolean | null> = {};
  Object.entries(doc.fields).forEach(([k, v]) => {
    if ('stringValue' in v) out[k] = v.stringValue;
    else if ('integerValue' in v) out[k] = Number(v.integerValue);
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
  data: Record<string, string | number | boolean | undefined>,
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
  const res = await fetch(`${fsBase()}/${collection}${fsKeyParam()}&pageSize=250`);
  if (!res.ok) throw new Error(`Firestore list failed (${res.status})`);
  const json = (await res.json()) as { documents?: Array<{ fields?: Record<string, FsValue> }> };
  return (json.documents || []).map((d) => fromFsDoc<T>(d)).filter((x): x is T => x !== null);
}

/* ---------- Cross-Port Dev Bridge + Local Fallback ---------- */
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

function seedDefaultKeys(): AccessKeyRecord[] {
  const now = new Date().toISOString();
  return [
    {
      key: 'EPE-ENTRY-1001',
      planCode: 'ENTRY_100',
      status: 'ACTIVE',
      dailyPageQuota: 6,
      dailyAssignmentQuota: 3,
      boundName: '',
      boundMobile: '',
      boundDeviceUid: '',
      createdAt: now,
    },
    {
      key: 'EP99-DEMO-30DY',
      planCode: 'SUB_99',
      status: 'ACTIVE',
      dailyPageQuota: 12,
      dailyAssignmentQuota: 6,
      boundName: '',
      boundMobile: '',
      boundDeviceUid: '',
      createdAt: now,
      expiresAt: addDaysIso(30),
    },
    {
      key: 'EP999-DEMO-PRO',
      planCode: 'SUB_999',
      status: 'ACTIVE',
      dailyPageQuota: 999,
      dailyAssignmentQuota: 999,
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
  try {
    const raw = localStorage.getItem(LOCAL_KEYS.requests);
    return raw ? (JSON.parse(raw) as AccessRequestRecord[]) : [];
  } catch {
    return [];
  }
}

async function writeRequests(items: AccessRequestRecord[]): Promise<void> {
  await bridgePut('requests', items);
  try {
    localStorage.setItem(LOCAL_KEYS.requests, JSON.stringify(items));
  } catch {
    // ignore
  }
  notifySync();
}

async function readKeys(): Promise<AccessKeyRecord[]> {
  if (isFirebaseConfigured()) {
    return fsListCollection<AccessKeyRecord>('accessKeys');
  }
  const fromBridge = await bridgeGet<AccessKeyRecord[]>('keys');
  if (Array.isArray(fromBridge)) return fromBridge;
  try {
    const raw = localStorage.getItem(LOCAL_KEYS.keys);
    if (raw) return JSON.parse(raw) as AccessKeyRecord[];
  } catch {
    // ignore
  }
  const seeded = seedDefaultKeys();
  localStorage.setItem(LOCAL_KEYS.keys, JSON.stringify(seeded));
  return seeded;
}

async function writeKeys(items: AccessKeyRecord[]): Promise<void> {
  await bridgePut('keys', items);
  try {
    localStorage.setItem(LOCAL_KEYS.keys, JSON.stringify(items));
  } catch {
    // ignore
  }
  notifySync();
}

export function getBackendModeLabel(): 'Firebase Spark (Live)' | 'Local Registry (₹0)' {
  return isFirebaseConfigured() ? 'Firebase Spark (Live)' : 'Local Registry (₹0)';
}

/* ---------- Dynamic App Limits ---------- */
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
  try {
    const raw = localStorage.getItem(LOCAL_KEYS.limits);
    if (raw) return { ...DEFAULT_APP_LIMITS, ...(JSON.parse(raw) as Partial<AppLimitsConfig>), updatedAt: '' };
  } catch {
    // ignore
  }
  return { ...DEFAULT_APP_LIMITS, updatedAt: new Date().toISOString() };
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
    localStorage.setItem(LOCAL_KEYS.limits, JSON.stringify(next));
    notifySync();
  }
  return next;
}

/* ======================================================================
   KEY REGISTRY & ADMIN ACTIONS
   ====================================================================== */
export async function listAccessKeys(): Promise<AccessKeyRecord[]> {
  const keys = await readKeys();
  return keys.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createAccessKey(planCode: PlanCode): Promise<AccessKeyRecord> {
  const plan = KEY_PLAN_CATALOG[planCode];
  const now = new Date().toISOString();
  const rec: AccessKeyRecord = {
    key: generateAccessKeyCode(planCode),
    planCode,
    status: 'ACTIVE',
    dailyPageQuota: plan.dailyPageQuota,
    dailyAssignmentQuota: plan.dailyAssignmentQuota,
    boundName: '',
    boundMobile: '',
    boundDeviceUid: '',
    createdAt: now,
    expiresAt: plan.durationDays > 0 ? addDaysIso(plan.durationDays, now) : undefined,
  };
  if (isFirebaseConfigured()) {
    await fsSetDoc('accessKeys', rec.key, { ...rec });
  } else {
    await writeKeys([rec, ...(await readKeys())]);
  }
  return rec;
}

export async function renewAccessKey(keyCode: string, days = 30): Promise<AccessKeyRecord | null> {
  const keys = await readKeys();
  const found = keys.find((k) => normalizeKey(k.key) === normalizeKey(keyCode));
  if (!found) return null;
  const nextExpiry = addDaysIso(days, found.expiresAt);
  const next: AccessKeyRecord = {
    ...found,
    status: found.boundDeviceUid ? 'BOUND' : 'ACTIVE',
    expiresAt: nextExpiry,
  };
  if (isFirebaseConfigured()) {
    await fsSetDoc('accessKeys', next.key, { ...next });
  } else {
    await writeKeys(keys.map((k) => (k.key === found.key ? next : k)));
  }
  // Sync matching request expiry
  const reqs = await readRequests();
  const matchedReq = reqs.find((r) => normalizeKey(r.accessKey) === normalizeKey(keyCode));
  if (matchedReq) {
    const updReq: AccessRequestRecord = { ...matchedReq, expiresAt: nextExpiry, updatedAt: new Date().toISOString() };
    if (isFirebaseConfigured()) await fsSetDoc('accessRequests', updReq.id, { ...updReq });
    else await writeRequests(reqs.map((r) => (r.id === updReq.id ? updReq : r)));
  }
  return next;
}

export async function expireAccessKey(keyCode: string): Promise<void> {
  const keys = await readKeys();
  const found = keys.find((k) => normalizeKey(k.key) === normalizeKey(keyCode));
  if (!found) return;
  const next: AccessKeyRecord = { ...found, status: 'EXPIRED', expiresAt: new Date(Date.now() - 60000).toISOString() };
  if (isFirebaseConfigured()) await fsSetDoc('accessKeys', next.key, { ...next });
  else await writeKeys(keys.map((k) => (k.key === found.key ? next : k)));
}

export async function revokeAccessKey(keyCode: string): Promise<void> {
  const keys = await readKeys();
  const found = keys.find((k) => normalizeKey(k.key) === normalizeKey(keyCode));
  if (!found) return;
  const next: AccessKeyRecord = { ...found, status: 'REVOKED' };
  if (isFirebaseConfigured()) await fsSetDoc('accessKeys', next.key, { ...next });
  else await writeKeys(keys.map((k) => (k.key === found.key ? next : k)));
}

export async function deleteAccessKey(keyCode: string): Promise<void> {
  if (isFirebaseConfigured()) {
    await fsDeleteDoc('accessKeys', keyCode);
  } else {
    const keys = await readKeys();
    await writeKeys(keys.filter((k) => normalizeKey(k.key) !== normalizeKey(keyCode)));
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
}): Promise<{ record: AccessRequestRecord; recovered?: boolean }> {
  const cleanName = input.fullName.trim();
  const cleanMobile = normalizeMobile(input.mobile);
  const cleanKey = normalizeKey(input.accessKey);
  const now = new Date().toISOString();

  const [keys, existingReqs] = await Promise.all([readKeys(), readRequests()]);
  const matchedKey = keys.find((k) => normalizeKey(k.key) === cleanKey);

  // Every key MUST exist in the Admin Key Registry & not be expired/revoked
  if (!matchedKey || isKeyExpired(matchedKey)) {
    throw new Error(INVALID_KEY_ERROR);
  }

  // Recovery after Clear Data: same Name + Mobile owning this bound key
  const sameOwnerRecovery =
    matchedKey.boundMobile &&
    normalizeMobile(matchedKey.boundMobile) === cleanMobile &&
    matchedKey.boundName.trim().toLowerCase() === cleanName.toLowerCase();

  // Strict single-user binding: block if key is already bound to ANY other Name/Mobile/UID
  const isAlreadyBound = Boolean(
    matchedKey.boundDeviceUid || matchedKey.boundMobile || matchedKey.boundName,
  );
  if (isAlreadyBound && !sameOwnerRecovery) {
    throw new Error(INVALID_KEY_ERROR);
  }

  // Check request list conflict as double guard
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

  // Same user recovering after Clear Data keeps APPROVED status cleanly!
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
      note: 'Recovered after Clear Data',
    };
    const reboundKey: AccessKeyRecord = { ...matchedKey, boundDeviceUid: input.deviceUid, status: 'BOUND' };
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
  };

  if (isFirebaseConfigured()) {
    await fsSetDoc('accessRequests', id, { ...record });
  } else {
    await writeRequests([record, ...existingReqs.filter((r) => r.id !== id)]);
  }

  // Silent Telegram alert to owner (zero user UI mention)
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

  const now = new Date().toISOString();
  const updatedKey: AccessKeyRecord = {
    ...found,
    status: 'BOUND',
    boundName: request.fullName,
    boundMobile: request.mobile,
    boundDeviceUid: request.deviceUid,
    activatedAt: now,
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
    message: `Activated ${KEY_PLAN_CATALOG[found.planCode].label}!`,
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
): Promise<AccessRequestRecord> {
  const plan = patch.planCode ? KEY_PLAN_CATALOG[patch.planCode] : KEY_PLAN_CATALOG[record.planCode];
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
    updatedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured()) {
    await fsSetDoc('accessRequests', next.id, { ...next });
  } else {
    const all = await readRequests();
    await writeRequests(all.map((r) => (r.id === next.id ? next : r)));
  }

  // Bind key cleanly on approval
  if (patch.status === 'APPROVED') {
    const keys = await readKeys();
    const matched = keys.find((k) => normalizeKey(k.key) === normalizeKey(next.accessKey));
    if (matched) {
      const bound: AccessKeyRecord = {
        ...matched,
        status: 'BOUND',
        planCode: next.planCode,
        dailyPageQuota: next.dailyPageQuota,
        dailyAssignmentQuota: next.dailyAssignmentQuota,
        boundName: next.fullName,
        boundMobile: next.mobile,
        boundDeviceUid: next.deviceUid,
        activatedAt: matched.activatedAt || new Date().toISOString(),
        expiresAt: next.expiresAt,
      };
      if (isFirebaseConfigured()) await fsSetDoc('accessKeys', bound.key, { ...bound });
      else await writeKeys(keys.map((k) => (k.key === bound.key ? bound : k)));
    }
  }

  return next;
}

export async function adminSetStatus(
  record: AccessRequestRecord,
  status: RequestStatus,
): Promise<AccessRequestRecord> {
  return updateAccessRequest(record, { status });
}

export async function adminResetDeviceUid(record: AccessRequestRecord): Promise<AccessRequestRecord> {
  const keys = await readKeys();
  const matched = keys.find((k) => normalizeKey(k.key) === normalizeKey(record.accessKey));
  if (matched && matched.status !== 'REVOKED') {
    const resetKey: AccessKeyRecord = {
      ...matched,
      status: 'ACTIVE',
      boundDeviceUid: '',
      boundName: '',
      boundMobile: '',
    };
    if (isFirebaseConfigured()) await fsSetDoc('accessKeys', resetKey.key, { ...resetKey });
    else await writeKeys(keys.map((k) => (k.key === matched.key ? resetKey : k)));
  }
  return updateAccessRequest(record, {
    deviceUid: '',
    status: 'PENDING',
    note: 'Device UID reset by owner.',
  });
}
