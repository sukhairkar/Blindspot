import { ANALYSIS_CONFIG } from "../config/analysisConfig";
import type {
  EngineAnalyzeOptions,
  EngineLineInternal,
  MultiPvCount,
  PositionAnalysis,
  RawEngineLine,
} from "../types/backend";
import {
  createStockfishWorker,
  type EngineWorkerTransport,
} from "./stockfish.worker";
import {
  normalizeUciScoreToWhite,
  parseBestMoveLine,
  parseUciInfoLine,
  uciPvToSan,
} from "./uciParser";

export interface IEngineClient {
  readonly concurrency?: number;
  analyzePosition(
    fen: string,
    options: EngineAnalyzeOptions
  ): Promise<PositionAnalysis>;
  dispose(): void;
}

export interface StockfishClientOptions {
  createWorker?: () => EngineWorkerTransport;
  positionTimeoutMs?: number;
}

interface ActiveWaiter {
  target: "uciok" | "readyok";
  resolve: () => void;
  reject: (err: Error) => void;
  timeoutId: ReturnType<typeof setTimeout>;
}

interface ActiveSearch {
  fen: string;
  depth: number;
  multiPv: MultiPvCount;
  sideToMove: "w" | "b";
  linesByRank: Map<number, RawEngineLine>;
  maxDepth: number;
  settled: boolean;
  timeoutId: ReturnType<typeof setTimeout>;
  signal?: AbortSignal;
  abortHandler?: () => void;
  resolve: (result: PositionAnalysis) => void;
  reject: (err: Error) => void;
}

function createAbortError(message = "Position analysis aborted"): Error {
  if (typeof DOMException !== "undefined") {
    return new DOMException(message, "AbortError");
  }
  const error = new Error(message);
  error.name = "AbortError";
  return error;
}

function getSideToMove(fen: string): "w" | "b" {
  const parts = fen.trim().split(/\s+/);
  return parts[1] === "b" ? "b" : "w";
}

export class StockfishClient implements IEngineClient {
  private readonly createWorkerFn: () => EngineWorkerTransport;
  private readonly positionTimeoutMs: number;

  private worker: EngineWorkerTransport | null = null;
  private uciInitialized = false;
  private supportsWdl = false;
  private wdlConfigured = false;
  private currentMultiPv: number | null = null;
  private disposed = false;

  private queue: Promise<void> = Promise.resolve();
  private activeWaiter: ActiveWaiter | null = null;
  private activeSearch: ActiveSearch | null = null;

  private messageListener: ((event: MessageEvent<unknown>) => void) | null =
    null;
  private errorListener: ((event: ErrorEvent) => void) | null = null;

  constructor(options: StockfishClientOptions = {}) {
    this.createWorkerFn = options.createWorker ?? (() => createStockfishWorker());
    this.positionTimeoutMs =
      options.positionTimeoutMs ?? ANALYSIS_CONFIG.engine.positionTimeoutMs;
  }

  analyzePosition(
    fen: string,
    options: EngineAnalyzeOptions
  ): Promise<PositionAnalysis> {
    if (this.disposed) {
      return Promise.reject(new Error("StockfishClient has been disposed"));
    }

    if (options.signal?.aborted) {
      return Promise.reject(createAbortError());
    }

    const task = this.queue.then(() => this.runAnalysis(fen, options));
    // Keep the internal chain alive even if an individual analysis rejects.
    this.queue = task.then(
      () => undefined,
      () => undefined
    );
    return task;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    const disposedError = new Error("StockfishClient disposed");

    if (this.activeWaiter) {
      clearTimeout(this.activeWaiter.timeoutId);
      const waiter = this.activeWaiter;
      this.activeWaiter = null;
      waiter.reject(disposedError);
    }

    if (this.activeSearch) {
      this.cleanupSearch(this.activeSearch);
      const search = this.activeSearch;
      this.activeSearch = null;
      if (!search.settled) {
        search.settled = true;
        search.reject(disposedError);
      }
    }

    this.teardownWorker();
  }

  private async runAnalysis(
    fen: string,
    options: EngineAnalyzeOptions
  ): Promise<PositionAnalysis> {
    if (this.disposed) {
      throw new Error("StockfishClient has been disposed");
    }
    if (options.signal?.aborted) {
      throw createAbortError();
    }

    await this.ensureReady(options.multiPv, options.signal);

    if (this.disposed) {
      throw new Error("StockfishClient has been disposed");
    }
    if (options.signal?.aborted) {
      throw createAbortError();
    }

    return this.executeSearch(fen, options);
  }

  private async ensureReady(
    multiPv: MultiPvCount,
    signal?: AbortSignal
  ): Promise<void> {
    if (!this.worker) {
      this.attachWorker(this.createWorkerFn());
      this.uciInitialized = false;
      this.supportsWdl = false;
      this.wdlConfigured = false;
      this.currentMultiPv = null;
    }

    let needsReadySync = false;

    if (!this.uciInitialized) {
      this.postCommand("uci");
      await this.waitForToken("uciok", signal);
      this.uciInitialized = true;
      needsReadySync = true;
    }

    if (this.supportsWdl && !this.wdlConfigured) {
      this.postCommand("setoption name UCI_ShowWDL value true");
      this.wdlConfigured = true;
      needsReadySync = true;
    }

    if (this.currentMultiPv !== multiPv) {
      this.postCommand(`setoption name MultiPV value ${multiPv}`);
      this.currentMultiPv = multiPv;
      needsReadySync = true;
    }

    if (needsReadySync) {
      this.postCommand("isready");
      await this.waitForToken("readyok", signal);
    }
  }

  private waitForToken(
    target: "uciok" | "readyok",
    signal?: AbortSignal
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      if (this.disposed) {
        reject(new Error("StockfishClient disposed"));
        return;
      }
      if (signal?.aborted) {
        reject(createAbortError());
        return;
      }

      const onAbort = () => {
        if (this.activeWaiter?.target === target) {
          clearTimeout(this.activeWaiter.timeoutId);
          this.activeWaiter = null;
          reject(createAbortError());
        }
      };

      signal?.addEventListener("abort", onAbort, { once: true });

      const timeoutId = setTimeout(() => {
        if (this.activeWaiter?.target === target) {
          this.activeWaiter = null;
          signal?.removeEventListener("abort", onAbort);
          this.teardownWorker();
          reject(
            new Error(
              `Timed out waiting for UCI '${target}' after ${this.positionTimeoutMs}ms`
            )
          );
        }
      }, this.positionTimeoutMs);

      this.activeWaiter = {
        target,
        resolve: () => {
          signal?.removeEventListener("abort", onAbort);
          resolve();
        },
        reject: (err: Error) => {
          signal?.removeEventListener("abort", onAbort);
          reject(err);
        },
        timeoutId,
      };
    });
  }

  private executeSearch(
    fen: string,
    options: EngineAnalyzeOptions
  ): Promise<PositionAnalysis> {
    const { depth, multiPv, signal } = options;

    return new Promise<PositionAnalysis>((resolve, reject) => {
      const search: ActiveSearch = {
        fen,
        depth,
        multiPv,
        sideToMove: getSideToMove(fen),
        linesByRank: new Map<number, RawEngineLine>(),
        maxDepth: 0,
        settled: false,
        timeoutId: setTimeout(() => {
          if (this.activeSearch !== search) return;
          this.cleanupSearch(search);
          this.activeSearch = null;
          // Engine search timed out; send stop and reset worker so next search is clean.
          try {
            this.postCommand("stop");
          } catch {
            // Ignore post errors if worker already closed
          }
          this.teardownWorker();
          if (!search.settled) {
            search.settled = true;
            search.reject(
              new Error(
                `Engine analysis timed out after ${this.positionTimeoutMs}ms`
              )
            );
          }
        }, this.positionTimeoutMs),
        signal,
        resolve,
        reject,
      };

      if (signal) {
        const onAbort = () => {
          if (this.activeSearch !== search) return;
          if (!search.settled) {
            search.settled = true;
            search.reject(createAbortError());
          }
          try {
            this.postCommand("stop");
          } catch {
            // Ignore if worker cannot accept messages
          }
        };
        search.abortHandler = onAbort;
        signal.addEventListener("abort", onAbort, { once: true });
      }

      this.activeSearch = search;
      this.postCommand(`position fen ${fen}`);
      const movetimeClause =
        options.movetimeMs && options.movetimeMs > 0
          ? ` movetime ${Math.round(options.movetimeMs)}`
          : "";
      this.postCommand(`go depth ${depth}${movetimeClause}`);
    }).then(
      async (result) => result,
      async (err) => {
        // If aborted while search was running, wait briefly for bestmove/readyok so
        // stale output does not bleed into the next queued position.
        if (err instanceof Error && err.name === "AbortError" && !this.disposed) {
          await this.drainAfterAbort();
        }
        throw err;
      }
    );
  }

  private async drainAfterAbort(): Promise<void> {
    if (!this.worker || this.disposed) return;

    // Wait for bestmove from `stop` or synchronize with `isready`.
    await new Promise<void>((resolve) => {
      const timeout = setTimeout(() => {
        if (this.activeWaiter?.target === "readyok") {
          clearTimeout(this.activeWaiter.timeoutId);
          this.activeWaiter = null;
        }
        if (this.activeSearch?.settled) {
          this.cleanupSearch(this.activeSearch);
          this.activeSearch = null;
        }
        // Unresponsive after stop; reset worker cleanly for subsequent positions.
        this.teardownWorker();
        resolve();
      }, 500);

      if (this.activeSearch?.settled) {
        this.cleanupSearch(this.activeSearch);
        this.activeSearch = null;
      }

      try {
        this.postCommand("isready");
      } catch {
        clearTimeout(timeout);
        this.teardownWorker();
        resolve();
        return;
      }

      this.activeWaiter = {
        target: "readyok",
        resolve: () => {
          clearTimeout(timeout);
          resolve();
        },
        reject: () => {
          clearTimeout(timeout);
          resolve();
        },
        timeoutId: timeout,
      };
    });
  }

  private attachWorker(worker: EngineWorkerTransport): void {
    this.worker = worker;

    const onMessage = (event: MessageEvent<unknown>) => {
      const payload =
        typeof event.data === "string" ? event.data : String(event.data ?? "");
      const lines = payload.split(/\r?\n/);
      for (const raw of lines) {
        const line = raw.trim();
        if (line) {
          this.handleEngineLine(line);
        }
      }
    };

    const onError = (event: ErrorEvent) => {
      const message = event?.message || "Stockfish worker error";
      const err = new Error(message);

      if (this.activeWaiter) {
        clearTimeout(this.activeWaiter.timeoutId);
        const waiter = this.activeWaiter;
        this.activeWaiter = null;
        waiter.reject(err);
      }

      if (this.activeSearch) {
        this.cleanupSearch(this.activeSearch);
        const search = this.activeSearch;
        this.activeSearch = null;
        if (!search.settled) {
          search.settled = true;
          search.reject(err);
        }
      }

      this.teardownWorker();
    };

    this.messageListener = onMessage;
    this.errorListener = onError;

    if (typeof worker.addEventListener === "function") {
      worker.addEventListener("message", onMessage);
      worker.addEventListener("error", onError);
    } else {
      worker.onmessage = onMessage;
      worker.onerror = onError;
    }
  }

  private teardownWorker(): void {
    const worker = this.worker;
    if (!worker) return;

    this.worker = null;
    this.uciInitialized = false;
    this.supportsWdl = false;
    this.wdlConfigured = false;
    this.currentMultiPv = null;

    if (typeof worker.removeEventListener === "function") {
      if (this.messageListener) {
        worker.removeEventListener("message", this.messageListener);
      }
      if (this.errorListener) {
        worker.removeEventListener("error", this.errorListener);
      }
    } else {
      worker.onmessage = null;
      worker.onerror = null;
    }

    this.messageListener = null;
    this.errorListener = null;

    try {
      worker.terminate();
    } catch {
      // Ignore worker termination errors
    }
  }

  private postCommand(command: string): void {
    if (!this.worker) {
      throw new Error("Stockfish worker is not initialized");
    }
    this.worker.postMessage(command);
  }

  private handleEngineLine(line: string): void {
    if (this.activeWaiter?.target === "uciok" && line.startsWith("option name UCI_ShowWDL")) {
      this.supportsWdl = true;
      return;
    }

    if (this.activeWaiter && line === this.activeWaiter.target) {
      const waiter = this.activeWaiter;
      clearTimeout(waiter.timeoutId);
      this.activeWaiter = null;
      waiter.resolve();
      return;
    }

    const search = this.activeSearch;
    if (!search || search.settled) {
      return;
    }

    if (line.startsWith("info ")) {
      const parsed = parseUciInfoLine(line);
      if (!parsed) return;

      if (parsed.multipv >= 1 && parsed.multipv <= search.multiPv) {
        const existing = search.linesByRank.get(parsed.multipv);
        if (!existing || parsed.depth >= existing.depth) {
          search.linesByRank.set(parsed.multipv, parsed);
        }
        if (parsed.depth > search.maxDepth) {
          search.maxDepth = parsed.depth;
        }
      }
      return;
    }

    const bestMove = parseBestMoveLine(line);
    if (bestMove) {
      this.cleanupSearch(search);
      this.activeSearch = null;
      search.settled = true;

      const sortedRawLines = Array.from(search.linesByRank.values()).sort(
        (a, b) => a.multipv - b.multipv
      );

      const lines: EngineLineInternal[] = sortedRawLines.map((raw) => {
        const normalized = normalizeUciScoreToWhite(
          raw.score,
          search.sideToMove,
          raw.wdl
        );
        const entry: EngineLineInternal = {
          rank: raw.multipv,
          evalCp: normalized.cp,
          mate: normalized.mate,
          uciMoves: raw.pvUci,
          sanMoves: uciPvToSan(search.fen, raw.pvUci),
        };
        if (normalized.wdl) {
          entry.wdl = normalized.wdl;
        }
        return entry;
      });

      const resolvedBestMoveUci =
        bestMove.bestMoveUci !== "(none)"
          ? bestMove.bestMoveUci
          : (lines[0]?.uciMoves[0] ?? "");

      // Keep lines[0] aligned with bestmove when a search stops mid-iteration on a bound
      if (
        resolvedBestMoveUci &&
        lines.length > 1 &&
        lines[0]?.uciMoves[0]?.toLowerCase() !==
          resolvedBestMoveUci.toLowerCase()
      ) {
        const matchIdx = lines.findIndex(
          (l) =>
            l.uciMoves[0]?.toLowerCase() === resolvedBestMoveUci.toLowerCase()
        );
        if (matchIdx > 0) {
          const [matched] = lines.splice(matchIdx, 1);
          lines.unshift(matched);
          lines.forEach((l, idx) => {
            l.rank = idx + 1;
          });
        }
      }

      search.resolve({
        fen: search.fen,
        depth: search.maxDepth > 0 ? search.maxDepth : search.depth,
        bestMoveUci: resolvedBestMoveUci,
        lines,
      });
    }
  }

  private cleanupSearch(search: ActiveSearch): void {
    clearTimeout(search.timeoutId);
    if (search.signal && search.abortHandler) {
      search.signal.removeEventListener("abort", search.abortHandler);
    }
  }
}
