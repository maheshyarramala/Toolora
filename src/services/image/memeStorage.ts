import type { MemeBrandKit, MemeDocumentState } from './memeMakerTypes';

const BRAND_KIT_STORAGE_KEY = 'toolora_meme_brand_kit_v1';
const DB_NAME = 'toolora_meme_templates_v1';
const STORE_NAME = 'templates';
const RECOVERY_STORE_NAME = 'recovery';
const RECOVERY_RECORD_ID = 'latest';
const MAX_SAVED_TEMPLATES = 20;

export interface SavedMemeTemplateSummary {
  id: string;
  name: string;
  savedAt: string;
  width: number;
  height: number;
  layoutId: MemeDocumentState['layoutId'];
}

interface StoredMemeTemplateRecord extends SavedMemeTemplateSummary {
  state: MemeDocumentState;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function loadMemeBrandKit(): MemeBrandKit | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(BRAND_KIT_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || typeof parsed.pageName !== 'string' || !isRecord(parsed.logo)) {
      return null;
    }
    return parsed as unknown as MemeBrandKit;
  } catch {
    return null;
  }
}

export function saveMemeBrandKit(kit: MemeBrandKit): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(BRAND_KIT_STORAGE_KEY, JSON.stringify(kit));
    return true;
  } catch {
    return false;
  }
}

export function clearMemeBrandKit(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(BRAND_KIT_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup errors in private contexts
  }
}

function openTemplatesDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, 2);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(RECOVERY_STORE_NAME)) {
          db.createObjectStore(RECOVERY_STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listCustomMemeTemplates(): Promise<SavedMemeTemplateSummary[]> {
  const db = await openTemplatesDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const records = (req.result as StoredMemeTemplateRecord[]) ?? [];
        const summaries = records
          .map(({ id, name, savedAt, width, height, layoutId }) => ({
            id,
            name,
            savedAt,
            width,
            height,
            layoutId,
          }))
          .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
        resolve(summaries);
      };
      req.onerror = () => resolve([]);
      tx.oncomplete = () => db.close();
    } catch {
      db.close();
      resolve([]);
    }
  });
}

export async function saveCustomMemeTemplate(
  name: string,
  state: MemeDocumentState,
): Promise<SavedMemeTemplateSummary | null> {
  const db = await openTemplatesDb();
  if (!db) return null;

  const cleanName = name.trim().slice(0, 64) || 'My Custom Template';
  const record: StoredMemeTemplateRecord = {
    id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    savedAt: new Date().toISOString(),
    width: state.width,
    height: state.height,
    layoutId: state.layoutId,
    state,
  };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record);

      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const all = ((getAllReq.result as StoredMemeTemplateRecord[]) ?? []).sort((a, b) =>
          b.savedAt.localeCompare(a.savedAt),
        );
        if (all.length > MAX_SAVED_TEMPLATES) {
          for (const extra of all.slice(MAX_SAVED_TEMPLATES)) {
            store.delete(extra.id);
          }
        }
      };

      tx.oncomplete = () => {
        db.close();
        resolve({
          id: record.id,
          name: record.name,
          savedAt: record.savedAt,
          width: record.width,
          height: record.height,
          layoutId: record.layoutId,
        });
      };
      tx.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function loadCustomMemeTemplate(id: string): Promise<MemeDocumentState | null> {
  const db = await openTemplatesDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        const record = req.result as StoredMemeTemplateRecord | undefined;
        resolve(record?.state ?? null);
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function deleteCustomMemeTemplate(id: string): Promise<boolean> {
  const db = await openTemplatesDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}


export interface MemeRecoverySnapshot {
  savedAt: string;
  state: MemeDocumentState;
}

interface StoredMemeRecoveryRecord extends MemeRecoverySnapshot {
  id: typeof RECOVERY_RECORD_ID;
}

/** Save the latest editor document locally so it can be recovered after a refresh. */
export async function saveMemeRecovery(state: MemeDocumentState): Promise<boolean> {
  const db = await openTemplatesDb();
  if (!db) return false;

  // Blob URLs cannot survive a reload. Keep video poster images as recoverable stills.
  const recoverableState: MemeDocumentState = {
    ...state,
    slots: state.slots.map((slot) => ({
      ...slot,
      mediaType: slot.mediaType === 'video' ? 'image' : slot.mediaType,
      videoObjectUrl: null,
      videoDuration: undefined,
    })),
  };
  const record: StoredMemeRecoveryRecord = {
    id: RECOVERY_RECORD_ID,
    savedAt: new Date().toISOString(),
    state: recoverableState,
  };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(RECOVERY_STORE_NAME, 'readwrite');
      tx.objectStore(RECOVERY_STORE_NAME).put(record);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

/** Return the last recovery snapshot, if one exists. */
export async function loadMemeRecovery(): Promise<MemeRecoverySnapshot | null> {
  const db = await openTemplatesDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(RECOVERY_STORE_NAME, 'readonly');
      const request = tx.objectStore(RECOVERY_STORE_NAME).get(RECOVERY_RECORD_ID);
      request.onsuccess = () => {
        const record = request.result as StoredMemeRecoveryRecord | undefined;
        resolve(record ? { savedAt: record.savedAt, state: record.state } : null);
      };
      request.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

/** Remove the recovery snapshot after the user starts a fresh project. */
export async function clearMemeRecovery(): Promise<boolean> {
  const db = await openTemplatesDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(RECOVERY_STORE_NAME, 'readwrite');
      tx.objectStore(RECOVERY_STORE_NAME).delete(RECOVERY_RECORD_ID);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}
