import { ANALYSIS_CONFIG } from "../config/analysisConfig";
import type {
  EngineAnalyzeOptions,
  EngineMode,
  PositionAnalysis,
} from "../types/backend";
import type { IEngineClient } from "./stockfishClient";
import { StockfishPool } from "./stockfishPool";
import { uciPvToSan } from "./uciParser";

interface ServerHealthResponse {
  ok?: boolean;
  mode?: string;
  concurrency?: number;
}

/**
 * Browser engine client that automatically uses the local full-NNUE / native
 * Vite engine bridge (`/api/engine/*`) when running locally, and transparently
 * falls back to the browser WASM `StockfishPool` when hosted statically.
 */
export class HybridEngineClient implements IEngineClient {
  readonly concurrency: number = ANALYSIS_CONFIG.engine.maxParallelWorkers;

  private fallbackPool: StockfishPool | null = null;
  private serverProbePromise: Promise<boolean> | null = null;
  private serverAvailable: boolean | null = null;
  private detectedMode: EngineMode = "lite-wasm";
  private disposed = false;

  private getFallbackPool(): StockfishPool {
    if (!this.fallbackPool) {
      this.fallbackPool = new StockfishPool();
    }
    return this.fallbackPool;
  }

  async getEngineMode(): Promise<EngineMode> {
    await this.isServerAvailable();
    return this.serverAvailable ? this.detectedMode : "lite-wasm";
  }

  private async isServerAvailable(): Promise<boolean> {
    if (this.serverAvailable !== null) {
      return this.serverAvailable;
    }
    if (typeof fetch !== "function" || typeof window === "undefined") {
      this.serverAvailable = false;
      return false;
    }
    if (!this.serverProbePromise) {
      this.serverProbePromise = (async () => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 500);
        try {
          const res = await fetch("/api/engine/health", {
            method: "GET",
            signal: controller.signal,
          });
          if (!res.ok) {
            this.serverAvailable = false;
            return false;
          }
          const data = (await res.json()) as ServerHealthResponse;
          this.serverAvailable = Boolean(data?.ok);
          if (data?.mode === "native" || data?.mode === "full-nnue-wasm") {
            this.detectedMode = data.mode;
          }
          return this.serverAvailable;
        } catch {
          this.serverAvailable = false;
          return false;
        } finally {
          clearTimeout(timer);
        }
      })();
    }
    return this.serverProbePromise;
  }

  async analyzePosition(
    fen: string,
    options: EngineAnalyzeOptions
  ): Promise<PositionAnalysis> {
    if (this.disposed) {
      throw new Error("HybridEngineClient has been disposed");
    }

    if (options.signal?.aborted) {
      const err = new Error("Position analysis aborted");
      err.name = "AbortError";
      throw err;
    }

    const useServer = await this.isServerAvailable();
    if (!useServer) {
      return this.getFallbackPool().analyzePosition(fen, options);
    }

    try {
      const res = await fetch("/api/engine/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fen,
          depth: options.depth,
          multiPv: options.multiPv,
          movetimeMs: options.movetimeMs,
        }),
        signal: options.signal,
      });

      if (!res.ok) {
        if (res.status === 404 || res.status === 503) {
          this.serverAvailable = false;
          return this.getFallbackPool().analyzePosition(fen, options);
        }
        throw new Error(`Local engine HTTP ${res.status}`);
      }

      const data = (await res.json()) as PositionAnalysis;
      for (const line of data.lines) {
        if (line.sanMoves.length === 0 && line.uciMoves.length > 0) {
          line.sanMoves = uciPvToSan(fen, line.uciMoves);
        }
      }
      return data;
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw err;
      }
      // On transient server error, fall back cleanly to browser WASM pool
      this.serverAvailable = false;
      return this.getFallbackPool().analyzePosition(fen, options);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.fallbackPool) {
      this.fallbackPool.dispose();
      this.fallbackPool = null;
    }
  }
}
