export interface LocalPhotoProjectSummary {
  id: string;
  name: string;
  width: number;
  height: number;
  layerCount: number;
  updatedAt: string;
  sizeBytes: number;
}

export interface LocalPhotoProjectRecord extends LocalPhotoProjectSummary {
  projectJson: string;
}

const DB_NAME = 'toolora_photo_projects_v1';
const STORE_NAME = 'projects';
const DB_VERSION = 1;
const MAX_LOCAL_PROJECTS = 15;

export function isLocalProjectStorageSupported(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isLocalProjectStorageSupported()) {
      reject(new Error('Local IndexedDB storage is unavailable in this browser context.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open local project database.'));
  });
}

export async function saveLocalPhotoProject(record: {
  id?: string;
  name: string;
  width: number;
  height: number;
  layerCount: number;
  projectJson: string;
}): Promise<LocalPhotoProjectSummary> {
  const db = await openDatabase();
  try {
    const id = record.id || `proj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const updatedAt = new Date().toISOString();
    const sizeBytes = new Blob([record.projectJson]).size;
    const item: LocalPhotoProjectRecord = {
      id,
      name: record.name.trim() || 'Untitled Photo Project',
      width: record.width,
      height: record.height,
      layerCount: record.layerCount,
      updatedAt,
      sizeBytes,
      projectJson: record.projectJson,
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Could not save project locally.'));
    });

    // Enforce bounded local storage count (drop oldest if above cap)
    const all = await listLocalPhotoProjects();
    if (all.length > MAX_LOCAL_PROJECTS) {
      const stale = all.slice(MAX_LOCAL_PROJECTS);
      for (const old of stale) {
        await deleteLocalPhotoProject(old.id);
      }
    }

    return {
      id: item.id,
      name: item.name,
      width: item.width,
      height: item.height,
      layerCount: item.layerCount,
      updatedAt: item.updatedAt,
      sizeBytes: item.sizeBytes,
    };
  } finally {
    db.close();
  }
}

export async function listLocalPhotoProjects(): Promise<LocalPhotoProjectSummary[]> {
  if (!isLocalProjectStorageSupported()) return [];
  const db = await openDatabase();
  try {
    const records = await new Promise<LocalPhotoProjectRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as LocalPhotoProjectRecord[]) ?? []);
      req.onerror = () => reject(req.error ?? new Error('Could not read saved projects.'));
    });

    return records
      .map(({ projectJson: _ignored, ...summary }) => summary)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } finally {
    db.close();
  }
}

export async function loadLocalPhotoProject(id: string): Promise<LocalPhotoProjectRecord | null> {
  if (!isLocalProjectStorageSupported()) return null;
  const db = await openDatabase();
  try {
    return await new Promise<LocalPhotoProjectRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => resolve((req.result as LocalPhotoProjectRecord | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('Could not load saved project.'));
    });
  } finally {
    db.close();
  }
}

export async function deleteLocalPhotoProject(id: string): Promise<void> {
  if (!isLocalProjectStorageSupported()) return;
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Could not delete saved project.'));
    });
  } finally {
    db.close();
  }
}
