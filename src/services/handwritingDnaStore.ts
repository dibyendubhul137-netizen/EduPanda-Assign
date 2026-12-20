import {
  SHEET_1_CHARS,
  type CharacterSample,
  type HandwritingDnaProfile,
} from '../types/handwritingDna';

/* ======================================================================
   PRIVATE LOCAL HANDWRITING DNA STORAGE (IndexedDB, ₹0, Device-Only)
   - Never uploaded to public servers or exposed to other users.
   - Deleting a profile permanently removes all its character & sheet blobs.
   ====================================================================== */

const DB_NAME = 'edupanda_handwriting_dna_v1';
const DB_VERSION = 1;
const STORE_PROFILES = 'profiles';
const STORE_SAMPLES = 'samples'; // key: `${profileId}::${char}`
const STORE_SHEETS = 'sheets';   // key: `${profileId}::${sheetId}`

const PROFILES_META_KEY = 'edupanda.dna.profilesMeta.v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROFILES)) {
        db.createObjectStore(STORE_PROFILES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SAMPLES)) {
        db.createObjectStore(STORE_SAMPLES, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_SHEETS)) {
        db.createObjectStore(STORE_SHEETS, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB unavailable'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB aborted'));
  });
}

function cacheProfilesMeta(list: HandwritingDnaProfile[]): void {
  try {
    localStorage.setItem(PROFILES_META_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function loadProfilesSync(): HandwritingDnaProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_META_KEY);
    return raw ? (JSON.parse(raw) as HandwritingDnaProfile[]) : [];
  } catch {
    return [];
  }
}

export async function listDnaProfiles(): Promise<HandwritingDnaProfile[]> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_PROFILES, 'readonly');
    const req = tx.objectStore(STORE_PROFILES).getAll();
    const rows = await new Promise<HandwritingDnaProfile[]>((resolve, reject) => {
      req.onsuccess = () => resolve((req.result || []) as HandwritingDnaProfile[]);
      req.onerror = () => reject(req.error);
    });
    db.close();
    const sorted = rows.sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || b.updatedAt.localeCompare(a.updatedAt));
    cacheProfilesMeta(sorted);
    return sorted;
  } catch {
    return loadProfilesSync();
  }
}

export async function saveDnaProfile(profile: HandwritingDnaProfile): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_PROFILES, 'readwrite');
  const store = tx.objectStore(STORE_PROFILES);

  if (profile.isDefault) {
    const allReq = store.getAll();
    await new Promise<void>((resolve) => {
      allReq.onsuccess = () => {
        const all = (allReq.result || []) as HandwritingDnaProfile[];
        all.forEach((p) => {
          if (p.id !== profile.id && p.isDefault) {
            store.put({ ...p, isDefault: false });
          }
        });
        resolve();
      };
      allReq.onerror = () => resolve();
    });
  }

  store.put(profile);
  await txDone(tx);
  db.close();
  await listDnaProfiles();
}

export async function createBlankDnaProfile(input: {
  name: string;
  language?: HandwritingDnaProfile['language'];
  writingStyle?: HandwritingDnaProfile['writingStyle'];
  inkColor?: string;
}): Promise<HandwritingDnaProfile> {
  const existing = await listDnaProfiles();
  const now = new Date().toISOString();
  const profile: HandwritingDnaProfile = {
    id: `dna-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: input.name.trim() || 'My Handwriting',
    language: input.language || 'english',
    writingStyle: input.writingStyle || 'natural',
    isDefault: existing.length === 0,
    penThickness: 1.0,
    inkColor: input.inkColor || '#1b3d8f',
    letterSpacing: 1,
    lineSpacing: 46,
    writingSlant: 0,
    baselineAlign: 2,
    variation: 35,
    sampleCount: 0,
    approvedCount: 0,
    coveragePct: 0,
    sheetImagesCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  await saveDnaProfile(profile);
  return profile;
}

export async function saveProfileSamples(
  profileId: string,
  samples: CharacterSample[],
): Promise<HandwritingDnaProfile | null> {
  const db = await openDb();
  const tx = db.transaction([STORE_SAMPLES, STORE_PROFILES], 'readwrite');
  const sampleStore = tx.objectStore(STORE_SAMPLES);
  const profileStore = tx.objectStore(STORE_PROFILES);

  for (const s of samples) {
    sampleStore.put({
      key: `${profileId}::${s.char}`,
      profileId,
      ...s,
    });
  }

  const pReq = profileStore.get(profileId);
  const profile = await new Promise<HandwritingDnaProfile | null>((resolve) => {
    pReq.onsuccess = () => resolve((pReq.result as HandwritingDnaProfile) || null);
    pReq.onerror = () => resolve(null);
  });

  // Recount total approved samples for this profile
  const allSamplesReq = sampleStore.getAll();
  const allSamples = await new Promise<Array<CharacterSample & { profileId: string }>>((resolve) => {
    allSamplesReq.onsuccess = () =>
      resolve(((allSamplesReq.result || []) as Array<CharacterSample & { profileId: string }>).filter((x) => x.profileId === profileId));
    allSamplesReq.onerror = () => resolve([]);
  });

  let updated: HandwritingDnaProfile | null = null;
  if (profile) {
    const approvedCount = allSamples.filter((s) => s.approved).length;
    updated = {
      ...profile,
      sampleCount: allSamples.length,
      approvedCount,
      coveragePct: Math.min(100, Math.round((approvedCount / SHEET_1_CHARS.length) * 100)),
      updatedAt: new Date().toISOString(),
    };
    profileStore.put(updated);
  }

  await txDone(tx);
  db.close();
  await listDnaProfiles();
  return updated;
}

export async function getProfileSamples(profileId: string): Promise<CharacterSample[]> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_SAMPLES, 'readonly');
    const req = tx.objectStore(STORE_SAMPLES).getAll();
    const rows = await new Promise<Array<CharacterSample & { profileId: string }>>((resolve) => {
      req.onsuccess = () =>
        resolve(((req.result || []) as Array<CharacterSample & { profileId: string }>).filter((r) => r.profileId === profileId));
      req.onerror = () => resolve([]);
    });
    db.close();
    return rows;
  } catch {
    return [];
  }
}

export async function saveProfileSheetImage(profileId: string, dataUrl: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([STORE_SHEETS, STORE_PROFILES], 'readwrite');
  const sStore = tx.objectStore(STORE_SHEETS);
  sStore.put({
    key: `${profileId}::${Date.now()}`,
    profileId,
    dataUrl,
    createdAt: new Date().toISOString(),
  });
  const pReq = tx.objectStore(STORE_PROFILES).get(profileId);
  await new Promise<void>((resolve) => {
    pReq.onsuccess = () => {
      const p = pReq.result as HandwritingDnaProfile | undefined;
      if (p) {
        tx.objectStore(STORE_PROFILES).put({
          ...p,
          sheetImagesCount: (p.sheetImagesCount || 0) + 1,
          updatedAt: new Date().toISOString(),
        });
      }
      resolve();
    };
    pReq.onerror = () => resolve();
  });
  await txDone(tx);
  db.close();
  await listDnaProfiles();
}

export async function deleteDnaProfile(profileId: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([STORE_PROFILES, STORE_SAMPLES, STORE_SHEETS], 'readwrite');
  tx.objectStore(STORE_PROFILES).delete(profileId);

  const wipeByProfile = (storeName: string) =>
    new Promise<void>((resolve) => {
      const st = tx.objectStore(storeName);
      const req = st.getAll();
      req.onsuccess = () => {
        const list = (req.result || []) as Array<{ key: string; profileId: string }>;
        list.forEach((row) => {
          if (row.profileId === profileId) st.delete(row.key);
        });
        resolve();
      };
      req.onerror = () => resolve();
    });

  await Promise.all([wipeByProfile(STORE_SAMPLES), wipeByProfile(STORE_SHEETS)]);
  await txDone(tx);
  db.close();
  await listDnaProfiles();
}

export async function wipeAllDnaData(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([STORE_PROFILES, STORE_SAMPLES, STORE_SHEETS], 'readwrite');
  tx.objectStore(STORE_PROFILES).clear();
  tx.objectStore(STORE_SAMPLES).clear();
  tx.objectStore(STORE_SHEETS).clear();
  await txDone(tx);
  db.close();
  localStorage.removeItem(PROFILES_META_KEY);
}
