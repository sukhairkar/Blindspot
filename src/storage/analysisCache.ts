import { ANALYSIS_CONFIG } from "../config/analysisConfig";
import type {
  AnalysisDepth,
  CachedGameAnalysis,
  MultiPvCount,
} from "../types/backend";

const { dbName, dbVersion, storeName, maxEntries: DEFAULT_MAX_ENTRIES } =
  ANALYSIS_CONFIG.cache;
const LAST_ACCESSED_INDEX = "byLastAccessed";

export interface AnalysisCacheStats {
  count: number;
  maxEntries: number;
}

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
          const store = db.createObjectStore(storeName, { keyPath: "cacheKey" });
          store.createIndex(LAST_ACCESSED_INDEX, "lastAccessedAt", {
            unique: false,
          });
        } else if (request.transaction) {
          const store = request.transaction.objectStore(storeName);
          store.clear();
          if (!store.indexNames.contains(LAST_ACCESSED_INDEX)) {
            store.createIndex(LAST_ACCESSED_INDEX, "lastAccessedAt", {
              unique: false,
            });
          }
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function runTx<T>(
  mode: IDBTransactionMode,
  fallback: T,
  work: (store: IDBObjectStore, setResult: (value: T) => void) => void
): Promise<T> {
  const db = await openAnalysisDb();
  if (!db) return fallback;

  return new Promise((resolve) => {
    let result = fallback;
    try {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      work(store, (value) => {
        result = value;
      });

      tx.oncomplete = () => {
        db.close();
        resolve(result);
      };
      tx.onerror = () => {
        db.close();
        resolve(fallback);
      };
      tx.onabort = () => {
        db.close();
        resolve(fallback);
      };
    } catch {
      db.close();
      resolve(fallback);
    }
  });
}

function evictOverflowEntries(store: IDBObjectStore, maxEntries: number): void {
  const cap = Math.max(0, Math.floor(maxEntries));
  if (cap === 0) {
    store.clear();
    return;
  }

  const countReq = store.count();
  countReq.onsuccess = () => {
    let toDelete = countReq.result - cap;
    if (toDelete <= 0) return;

    const cursorSource = store.indexNames.contains(LAST_ACCESSED_INDEX)
      ? store.index(LAST_ACCESSED_INDEX).openKeyCursor(null, "next")
      : store.openKeyCursor(null, "next");

    cursorSource.onsuccess = () => {
      const cursor = cursorSource.result;
      if (!cursor || toDelete <= 0) return;
      store.delete(cursor.primaryKey);
      toDelete--;
      if (toDelete > 0) {
        cursor.continue();
      }
    };
  };
}

/**
 * Retrieves cached engine position analyses for a game + depth + MultiPV key
 * and refreshes `lastAccessedAt` for LRU ordering. Returns `null` when missing
 * or when IndexedDB is unavailable.
 */
export async function getCachedAnalysis(
  cacheKey: string
): Promise<CachedGameAnalysis | null> {
  return runTx<CachedGameAnalysis | null>("readwrite", null, (store, setResult) => {
    const req = store.get(cacheKey);
    req.onsuccess = () => {
      const entry = (req.result as CachedGameAnalysis | undefined) ?? null;
      if (!entry) {
        setResult(null);
        return;
      }
      const updated: CachedGameAnalysis = {
        ...entry,
        lastAccessedAt: Date.now(),
      };
      store.put(updated);
      setResult(updated);
    };
    req.onerror = () => setResult(null);
  });
}

/**
 * Persists a `CachedGameAnalysis` record into IndexedDB and evicts the least
 * recently accessed entries whenever the store exceeds `maxEntries`.
 */
export async function saveCachedAnalysis(
  entry: CachedGameAnalysis,
  maxEntries: number = DEFAULT_MAX_ENTRIES
): Promise<void> {
  const now = Date.now();
  const record: CachedGameAnalysis = {
    ...entry,
    lastAccessedAt: entry.lastAccessedAt ?? entry.createdAt ?? now,
  };

  await runTx<void>("readwrite", undefined, (store) => {
    const putReq = store.put(record);
    putReq.onsuccess = () => {
      evictOverflowEntries(store, maxEntries);
    };
  });
}

/**
 * Returns the number of cached games currently stored in IndexedDB and the cap.
 */
export async function getAnalysisCacheStats(): Promise<AnalysisCacheStats> {
  const count = await runTx<number>("readonly", 0, (store, setResult) => {
    const req = store.count();
    req.onsuccess = () => setResult(req.result);
    req.onerror = () => setResult(0);
  });
  return { count, maxEntries: DEFAULT_MAX_ENTRIES };
}

/**
 * Deletes a single cached analysis entry by cacheKey.
 * No-ops gracefully when IndexedDB is unavailable.
 */
export async function deleteCachedAnalysis(cacheKey: string): Promise<void> {
  await runTx<void>("readwrite", undefined, (store) => {
    store.delete(cacheKey);
  });
}

/**
 * Clears all cached game analyses from the IndexedDB store.
 * No-ops gracefully when IndexedDB is unavailable.
 */
export async function clearAnalysisCache(): Promise<void> {
  await runTx<void>("readwrite", undefined, (store) => {
    store.clear();
  });
}
