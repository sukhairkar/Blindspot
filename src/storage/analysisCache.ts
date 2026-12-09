import { ANALYSIS_CONFIG } from "../config/analysisConfig";
import type {
  AnalysisDepth,
  CachedGameAnalysis,
  MultiPvCount,
} from "../types/backend";

const { dbName, dbVersion, storeName } = ANALYSIS_CONFIG.cache;

/**
 * Builds a deterministic cache key from the game hash and engine settings.
 */
export function buildCacheKey(
  pgnHash: string,
  depth: AnalysisDepth,
  multiPv: MultiPvCount
): string {
  return `${pgnHash}:d${depth}:pv${multiPv}`;
}

function getIndexedDbFactory(): IDBFactory | null {
  try {
    if (typeof globalThis !== "undefined" && globalThis.indexedDB) {
      return globalThis.indexedDB;
    }
  } catch {
    // Ignore restricted environment access errors
  }
  return null;
}

function openAnalysisDb(): Promise<IDBDatabase | null> {
  const idb = getIndexedDbFactory();
  if (!idb) return Promise.resolve(null);

  return new Promise((resolve) => {
    try {
      const request = idb.open(dbName, dbVersion);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: "cacheKey" });
        } else if (request.transaction) {
          request.transaction.objectStore(storeName).clear();
        }
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        resolve(null);
      };

      request.onblocked = () => {
        resolve(null);
      };
    } catch {
      resolve(null);
    }
  });
}

/**
 * Retrieves cached engine position analyses for a game + depth + MultiPV key.
 * Returns `null` when missing or when IndexedDB is unavailable.
 */
export async function getCachedAnalysis(
  cacheKey: string
): Promise<CachedGameAnalysis | null> {
  const db = await openAnalysisDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, "readonly");
      const store = tx.objectStore(storeName);
      const req = store.get(cacheKey);
      let result: CachedGameAnalysis | null = null;

      req.onsuccess = () => {
        result = (req.result as CachedGameAnalysis | undefined) ?? null;
      };
      req.onerror = () => {
        result = null;
      };

      tx.oncomplete = () => {
        db.close();
        resolve(result);
      };
      tx.onerror = () => {
        db.close();
        resolve(null);
      };
      tx.onabort = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

/**
 * Persists a `CachedGameAnalysis` record into IndexedDB.
 * No-ops gracefully when IndexedDB is unavailable.
 */
export async function saveCachedAnalysis(
  entry: CachedGameAnalysis
): Promise<void> {
  const db = await openAnalysisDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      store.put(entry);

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/**
 * Deletes a single cached analysis entry by cacheKey.
 * No-ops gracefully when IndexedDB is unavailable.
 */
export async function deleteCachedAnalysis(cacheKey: string): Promise<void> {
  const db = await openAnalysisDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      store.delete(cacheKey);

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/**
 * Clears all cached game analyses from the IndexedDB store.
 * No-ops gracefully when IndexedDB is unavailable.
 */
export async function clearAnalysisCache(): Promise<void> {
  const db = await openAnalysisDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      store.clear();

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
