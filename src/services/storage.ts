import { saveAs } from 'file-saver';
import { APP_BRAND } from '../config/access';
import type {
  AISettings,
  SavedDocument,
  StudentDefaults,
  UndoSnapshot,
} from '../types';

/* ======================================================================
   ACCOUNT-ISOLATED LOCAL STORAGE
   Every user's library, drafts, undo history & cover defaults are keyed
   by their own authenticated `accountScope` (mobile + accessKey), so
   switching accounts on the same phone NEVER leaks Account A's data into
   Account B!
   ====================================================================== */

const BASE_KEYS = {
  library: 'edupanda.library.v3',
  undoStack: 'edupanda.undoStack.v3',
  studentDefaults: 'edupanda.studentDefaults.v3',
  aiSettings: 'edupanda.aiSettings.v2',
  activeDraft: 'edupanda.activeDraft.v3',
} as const;

function scoped(base: string, accountScope?: string): string {
  const clean = (accountScope || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  return clean ? `${base}.${clean}` : `${base}.guest`;
}

export const DEFAULT_STUDENT: StudentDefaults = {
  name: '',
  rollNo: '',
  course: 'B.Tech / Semester 3',
  college: '',
  subject: 'Computer Science',
};

export const DEFAULT_AI_SETTINGS: AISettings = {
  provider: 'offline-smart',
  apiKey: '',
  model: 'gemini-2.0-flash',
  ollamaUrl: 'http://localhost:11434',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLibrary(accountScope?: string): SavedDocument[] {
  const data = safeRead<SavedDocument[]>(scoped(BASE_KEYS.library, accountScope), []);
  return Array.isArray(data) ? data : [];
}

export function saveLibrary(items: SavedDocument[], accountScope?: string): void {
  safeWrite(scoped(BASE_KEYS.library, accountScope), items.slice(0, 60));
}

export function loadUndoStack(accountScope?: string): UndoSnapshot[] {
  const data = safeRead<UndoSnapshot[]>(scoped(BASE_KEYS.undoStack, accountScope), []);
  return Array.isArray(data) ? data : [];
}

export function saveUndoStack(stack: UndoSnapshot[], accountScope?: string): void {
  safeWrite(scoped(BASE_KEYS.undoStack, accountScope), stack.slice(0, 15));
}

export function pushUndoSnapshot(
  currentStack: UndoSnapshot[],
  label: string,
  librarySnapshot: SavedDocument[],
  accountScope?: string,
): UndoSnapshot[] {
  const snap: UndoSnapshot = {
    id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    timestamp: new Date().toISOString(),
    library: JSON.parse(JSON.stringify(librarySnapshot)) as SavedDocument[],
  };
  const next = [snap, ...currentStack].slice(0, 15);
  saveUndoStack(next, accountScope);
  return next;
}

export function loadStudentDefaults(accountScope?: string): StudentDefaults {
  return {
    ...DEFAULT_STUDENT,
    ...safeRead<Partial<StudentDefaults>>(scoped(BASE_KEYS.studentDefaults, accountScope), {}),
  };
}

export function saveStudentDefaults(data: StudentDefaults, accountScope?: string): void {
  safeWrite(scoped(BASE_KEYS.studentDefaults, accountScope), data);
}

export function loadAISettings(): AISettings {
  return { ...DEFAULT_AI_SETTINGS, ...safeRead<Partial<AISettings>>(BASE_KEYS.aiSettings, {}) };
}

export function saveAISettings(data: AISettings): void {
  safeWrite(BASE_KEYS.aiSettings, data);
}

export function loadActiveDraft(accountScope?: string): SavedDocument | null {
  const data = safeRead<SavedDocument | null>(scoped(BASE_KEYS.activeDraft, accountScope), null);
  if (!data || !Array.isArray(data.pages) || !Array.isArray(data.slides)) return null;
  return data;
}

export function saveActiveDraft(doc: SavedDocument, accountScope?: string): void {
  safeWrite(scoped(BASE_KEYS.activeDraft, accountScope), doc);
}

export interface LocalBackupFile {
  app: string;
  brand: string;
  version: string;
  exportedAt: string;
  library: SavedDocument[];
  studentDefaults: StudentDefaults;
}

export function exportBackupFile(
  library: SavedDocument[],
  studentDefaults: StudentDefaults,
): void {
  const payload: LocalBackupFile = {
    app: APP_BRAND.appName,
    brand: APP_BRAND.company,
    version: APP_BRAND.version,
    exportedAt: new Date().toISOString(),
    library,
    studentDefaults,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  saveAs(blob, `edupanda-backup-${new Date().toISOString().slice(0, 10)}.json`);
}

export async function parseBackupFile(file: File): Promise<LocalBackupFile> {
  const parsed = JSON.parse(await file.text()) as Partial<LocalBackupFile>;
  if (!parsed || !Array.isArray(parsed.library)) {
    throw new Error('Invalid backup JSON file.');
  }
  return {
    app: APP_BRAND.appName,
    brand: APP_BRAND.company,
    version: parsed.version || APP_BRAND.version,
    exportedAt: parsed.exportedAt || new Date().toISOString(),
    library: parsed.library,
    studentDefaults: { ...DEFAULT_STUDENT, ...(parsed.studentDefaults || {}) },
  };
}
