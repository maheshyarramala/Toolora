import type { MemeBrandKit, MemeDocumentState } from './memeMakerTypes';

const BRAND_KIT_STORAGE_KEY = 'toolora_meme_brand_kit_v1';
const DB_NAME = 'toolora_meme_templates_v1';
const STORE_NAME = 'templates';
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
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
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
