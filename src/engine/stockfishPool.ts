import { ANALYSIS_CONFIG } from "../config/analysisConfig";
import type { EngineAnalyzeOptions, PositionAnalysis } from "../types/backend";
import {
  StockfishClient,
  type IEngineClient,
  type StockfishClientOptions,
} from "./stockfishClient";

export function getRecommendedWorkerCount(
  maxWorkers: number = ANALYSIS_CONFIG.engine.maxParallelWorkers
): number {
  const hw =
    typeof navigator !== "undefined" &&
    typeof navigator.hardwareConcurrency === "number" &&
    Number.isFinite(navigator.hardwareConcurrency)
      ? navigator.hardwareConcurrency
      : 4;
  return Math.max(2, Math.min(maxWorkers, Math.max(2, hw - 1)));
}

export interface StockfishPoolOptions extends StockfishClientOptions {
  concurrency?: number;
}

interface PoolSlot {
  client: StockfishClient;
  inFlight: number;
}

/**
 * Pool of independent StockfishClient Web Workers for parallel position evaluation.
 * Workers are instantiated lazily on demand up to `concurrency` and reused across games.
 */
export class StockfishPool implements IEngineClient {
  readonly concurrency: number;
  private readonly clientOptions: StockfishClientOptions;
  private readonly slots: PoolSlot[] = [];
  private disposed = false;

  constructor(options: StockfishPoolOptions = {}) {
    const { concurrency, ...clientOptions } = options;
    this.concurrency = Math.max(
      1,
      Math.floor(concurrency ?? getRecommendedWorkerCount())
    );
    this.clientOptions = clientOptions;
  }

  private acquireSlot(): PoolSlot {
    // Prefer an already-created idle slot first
    for (const slot of this.slots) {
      if (slot.inFlight === 0) {
        return slot;
      }
    }

    // Lazily spin up another worker up to `concurrency`
    if (this.slots.length < this.concurrency) {
      const slot: PoolSlot = {
        client: new StockfishClient(this.clientOptions),
        inFlight: 0,
      };
      this.slots.push(slot);
      return slot;
    }

    // All slots busy: pick the one with the fewest queued positions
    let best = this.slots[0];
    for (let i = 1; i < this.slots.length; i++) {
      if (this.slots[i].inFlight < best.inFlight) {
        best = this.slots[i];
      }
    }
    return best;
  }

  async analyzePosition(
    fen: string,
    options: EngineAnalyzeOptions
  ): Promise<PositionAnalysis> {
    if (this.disposed) {
      throw new Error("StockfishPool has been disposed");
    }

    const slot = this.acquireSlot();
    slot.inFlight++;
    try {
      return await slot.client.analyzePosition(fen, options);
    } finally {
      slot.inFlight = Math.max(0, slot.inFlight - 1);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const slot of this.slots) {
      slot.client.dispose();
    }
    this.slots.length = 0;
  }
}
