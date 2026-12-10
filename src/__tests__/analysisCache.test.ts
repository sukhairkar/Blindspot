import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ANALYSIS_CONFIG } from "../config/analysisConfig";
import {
  buildCacheKey,
  clearAnalysisCache,
  deleteCachedAnalysis,
  getAnalysisCacheStats,
  getCachedAnalysis,
  saveCachedAnalysis,
} from "../storage/analysisCache";
import type { CachedGameAnalysis } from "../types/backend";

function makeEntry(
  id: string,
  timestamp: number
): CachedGameAnalysis {
  return {
    cacheKey: buildCacheKey(id, 16, 3),
    pgnHash: id,
    depth: 16,
    multiPv: 3,
    createdAt: timestamp,
    lastAccessedAt: timestamp,
    positions: {},
  };
}

describe("analysisCache (IndexedDB LRU)", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await clearAnalysisCache();
  });

  it("saves, reads, counts, deletes, and clears entries", async () => {
    const entry = makeEntry("game-1", 1000);
    await saveCachedAnalysis(entry);

    const stats = await getAnalysisCacheStats();
    expect(stats.count).toBe(1);
    expect(stats.maxEntries).toBe(ANALYSIS_CONFIG.cache.maxEntries);

    const loaded = await getCachedAnalysis(entry.cacheKey);
    expect(loaded?.pgnHash).toBe("game-1");
    expect(loaded?.lastAccessedAt).toBeGreaterThanOrEqual(1000);

    await deleteCachedAnalysis(entry.cacheKey);
    expect((await getAnalysisCacheStats()).count).toBe(0);

    await saveCachedAnalysis(makeEntry("game-2", 2000));
    expect((await getAnalysisCacheStats()).count).toBe(1);
    await clearAnalysisCache();
    expect((await getAnalysisCacheStats()).count).toBe(0);
  });

  it("evicts least recently accessed entries beyond maxEntries", async () => {
    let clock = 1000;
    vi.spyOn(Date, "now").mockImplementation(() => ++clock);

    await saveCachedAnalysis(makeEntry("g1", 100), 3);
    await saveCachedAnalysis(makeEntry("g2", 200), 3);
    await saveCachedAnalysis(makeEntry("g3", 300), 3);

    // Touch g1 so g2 becomes the least recently accessed entry
    const touched = await getCachedAnalysis(buildCacheKey("g1", 16, 3));
    expect(touched).not.toBeNull();

    // Saving a 4th entry with cap=3 should evict g2, keeping g1, g3, g4
    await saveCachedAnalysis(makeEntry("g4", 400), 3);

    expect((await getAnalysisCacheStats()).count).toBe(3);
    expect(await getCachedAnalysis(buildCacheKey("g2", 16, 3))).toBeNull();
    expect(await getCachedAnalysis(buildCacheKey("g1", 16, 3))).not.toBeNull();
    expect(await getCachedAnalysis(buildCacheKey("g3", 16, 3))).not.toBeNull();
    expect(await getCachedAnalysis(buildCacheKey("g4", 16, 3))).not.toBeNull();
  });
});
