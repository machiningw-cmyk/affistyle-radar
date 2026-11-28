import type { AvatarProfile, CsvDataset } from "@/types";

const DB_NAME = "affistyle_db";
const DB_VERSION = 1;

export type StoreName =
  | "assets"
  | "daily_cache"
  | "analysis_history"
  | "studio_projects";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB tidak tersedia di browser ini."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("assets")) {
        db.createObjectStore("assets", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("daily_cache")) {
        db.createObjectStore("daily_cache", { keyPath: "cacheKey" });
      }
      if (!db.objectStoreNames.contains("analysis_history")) {
        db.createObjectStore("analysis_history", { keyPath: "queryKey" });
      }
      if (!db.objectStoreNames.contains("studio_projects")) {
        db.createObjectStore("studio_projects", { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Gagal membuka IndexedDB."));
  });
}

export async function idbGet<T>(
  storeName: StoreName,
  key: string
): Promise<T | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function idbPut<T>(storeName: StoreName, value: T): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function idbDelete(
  storeName: StoreName,
  key: string
): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// --- Avatar permanen helpers ---
export async function getSavedAvatar(): Promise<AvatarProfile | null> {
  try {
    return await idbGet<AvatarProfile>("assets", "user_avatar");
  } catch {
    return null;
  }
}

export async function saveAvatar(profile: AvatarProfile): Promise<void> {
  await idbPut<AvatarProfile>("assets", profile);
}

export async function removeAvatar(): Promise<void> {
  await idbDelete("assets", "user_avatar");
}

// --- CSV Dataset helpers ---
export async function getSavedCsvDataset(): Promise<CsvDataset | null> {
  try {
    return await idbGet<CsvDataset>("assets", "tiktok_csv");
  } catch {
    return null;
  }
}

export async function saveCsvDataset(dataset: CsvDataset): Promise<void> {
  await idbPut<CsvDataset>("assets", dataset);
}

export async function removeCsvDataset(): Promise<void> {
  await idbDelete("assets", "tiktok_csv");
}
