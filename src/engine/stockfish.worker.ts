/// <reference lib="webworker" />

export const STOCKFISH_WORKER_URL = "/stockfish/stockfish-19-lite-single.js";

/**
 * Minimal Worker-like transport contract shared between real browser Web Workers
 * and deterministic test mocks.
 */
export interface EngineWorkerTransport {
  postMessage(command: string): void;
  terminate(): void;
  onmessage?: ((event: MessageEvent<unknown>) => void) | null;
  onerror?: ((event: ErrorEvent) => void) | null;
  addEventListener?: (
    type: "message" | "error",
    listener: (event: any) => void
  ) => void;
  removeEventListener?: (
    type: "message" | "error",
    listener: (event: any) => void
  ) => void;
}

/**
 * Instantiates the classic Web Worker for Stockfish 19 Lite Single-Threaded WASM
 * directly from `/public/stockfish/stockfish-19-lite-single.js` so Vite bundling
 * does not rewrite WASM relative paths.
 */
export function createStockfishWorker(
  scriptUrl: string = STOCKFISH_WORKER_URL
): Worker {
  if (typeof Worker === "undefined") {
    throw new Error(
      "Web Workers are not available in this environment. Inject a custom worker transport for non-browser execution."
    );
  }
  return new Worker(scriptUrl);
}

/**
 * Optional self-contained Worker bridge when this file is loaded directly as a
 * Web Worker via `new Worker(new URL("./stockfish.worker.ts", import.meta.url))`.
 * Guarded so importing `createStockfishWorker()` on the main thread or in Node
 * has zero side effects.
 */
if (
  typeof self !== "undefined" &&
  typeof (self as unknown as { importScripts?: (...urls: string[]) => void })
    .importScripts === "function" &&
  typeof window === "undefined"
) {
  const scope = self as unknown as DedicatedWorkerGlobalScope & {
    importScripts: (...urls: string[]) => void;
  };
  scope.importScripts(
    `${STOCKFISH_WORKER_URL}#${encodeURIComponent("/stockfish/stockfish-19-lite-single.wasm")}`
  );
}
