import { saveAs } from 'file-saver';
import { APP_BRAND } from '../config/access';
import type {
  AISettings,
  SavedDocument,
  StudentDefaults,
  UndoSnapshot,
} from '../types';

const STORAGE_KEYS = {
  library: 'edupanda.library.v2',
  undoStack: 'edupanda.undoStack.v2',
  studentDefaults: 'edupanda.studentDefaults.v2',
  aiSettings: 'edupanda.aiSettings.v2',
  activeDraft: 'edupanda.activeDraft.v1',
} as const;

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

export function loadLibrary(): SavedDocument[] {
  const data = safeRead<SavedDocument[]>(STORAGE_KEYS.library, []);
  return Array.isArray(data) ? data : [];
}

export function saveLibrary(items: SavedDocument[]): void {
  safeWrite(STORAGE_KEYS.library, items.slice(0, 60));
}

export function loadUndoStack(): UndoSnapshot[] {
  const data = safeRead<UndoSnapshot[]>(STORAGE_KEYS.undoStack, []);
  return Array.isArray(data) ? data : [];
}

export function saveUndoStack(stack: UndoSnapshot[]): void {
  safeWrite(STORAGE_KEYS.undoStack, stack.slice(0, 15));
}

export function pushUndoSnapshot(
  currentStack: UndoSnapshot[],
  label: string,
  librarySnapshot: SavedDocument[],
): UndoSnapshot[] {
  const snap: UndoSnapshot = {
    id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    timestamp: new Date().toISOString(),
    library: JSON.parse(JSON.stringify(librarySnapshot)) as SavedDocument[],
  };
  const next = [snap, ...currentStack].slice(0, 15);
  saveUndoStack(next);
  return next;
}

export function loadStudentDefaults(): StudentDefaults {
  return { ...DEFAULT_STUDENT, ...safeRead<Partial<StudentDefaults>>(STORAGE_KEYS.studentDefaults, {}) };
}

export function saveStudentDefaults(data: StudentDefaults): void {
  safeWrite(STORAGE_KEYS.studentDefaults, data);
}

export function loadAISettings(): AISettings {
  return { ...DEFAULT_AI_SETTINGS, ...safeRead<Partial<AISettings>>(STORAGE_KEYS.aiSettings, {}) };
}

export function saveAISettings(data: AISettings): void {
  safeWrite(STORAGE_KEYS.aiSettings, data);
}

export function loadActiveDraft(): SavedDocument | null {
  const data = safeRead<SavedDocument | null>(STORAGE_KEYS.activeDraft, null);
  if (!data || !Array.isArray(data.pages) || !Array.isArray(data.slides)) return null;
  return data;
}

export function saveActiveDraft(doc: SavedDocument): void {
  safeWrite(STORAGE_KEYS.activeDraft, doc);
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
