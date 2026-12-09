import { describe, expect, it, vi } from "vitest";
import {
  normalizeUciScoreToWhite,
  parseBestMoveLine,
  parseUciInfoLine,
  uciPvToSan,
} from "../engine/uciParser";
import { StockfishClient } from "../engine/stockfishClient";
import type { EngineWorkerTransport } from "../engine/stockfish.worker";

const START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4_FEN =
  "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

class MockWorkerTransport implements EngineWorkerTransport {
  public commands: string[] = [];
  public terminated = false;
  private listeners = new Map<string, Set<(event: any) => void>>();
  public onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  public onerror: ((event: ErrorEvent) => void) | null = null;

  private handler: (cmd: string, worker: MockWorkerTransport) => void;

  constructor(handler: (cmd: string, worker: MockWorkerTransport) => void) {
    this.handler = handler;
  }

  addEventListener(
    type: "message" | "error",
    listener: (event: any) => void
  ): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener);
  }

  removeEventListener(
    type: "message" | "error",
    listener: (event: any) => void
  ): void {
    this.listeners.get(type)?.delete(listener);
  }

  postMessage(command: string): void {
    this.commands.push(command);
    this.handler(command, this);
  }

  terminate(): void {
    this.terminated = true;
  }

  emitMessage(data: string): void {
    const event = { data } as MessageEvent<unknown>;
    const set = this.listeners.get("message");
    if (set && set.size > 0) {
      for (const listener of set) {
        listener(event);
      }
    } else if (this.onmessage) {
      this.onmessage(event);
    }
  }

  emitError(message: string): void {
    const event = { message } as ErrorEvent;
    const set = this.listeners.get("error");
    if (set && set.size > 0) {
      for (const listener of set) {
        listener(event);
      }
    } else if (this.onerror) {
      this.onerror(event);
    }
  }
}

describe("parseUciInfoLine", () => {
  it("parses a standard centipawn info line with all fields", () => {
    const line =
      "info depth 16 seldepth 22 multipv 1 score cp 38 nodes 145020 nps 512000 hashfull 15 time 283 pv e2e4 e7e5 g1f3 b8c6";
    expect(parseUciInfoLine(line)).toEqual({
      multipv: 1,
      depth: 16,
      seldepth: 22,
      nodes: 145020,
      nps: 512000,
      score: { type: "cp", value: 38 },
      pvUci: ["e2e4", "e7e5", "g1f3", "b8c6"],
    });
  });

  it("parses negative centipawn scores accurately", () => {
    const line =
      "info depth 14 seldepth 19 multipv 2 score cp -275 nodes 82000 nps 410000 pv d7d5 e4d5 d8d5";
    expect(parseUciInfoLine(line)).toEqual({
      multipv: 2,
      depth: 14,
      seldepth: 19,
      nodes: 82000,
      nps: 410000,
      score: { type: "cp", value: -275 },
      pvUci: ["d7d5", "e4d5", "d8d5"],
    });
  });

  it("parses positive and negative mate scores", () => {
    const mateForMover =
      "info depth 18 seldepth 8 multipv 1 score mate 3 nodes 5400 pv d1h5 g7g6 h5e5 f8e7 e5h8";
    expect(parseUciInfoLine(mateForMover)).toEqual({
      multipv: 1,
      depth: 18,
      seldepth: 8,
      nodes: 5400,
      score: { type: "mate", value: 3 },
      pvUci: ["d1h5", "g7g6", "h5e5", "f8e7", "e5h8"],
    });

    const mateAgainstMover =
      "info depth 12 multipv 1 score mate -2 pv f2f3 e7e5 g2g4 d8h4";
    expect(parseUciInfoLine(mateAgainstMover)).toEqual({
      multipv: 1,
      depth: 12,
      score: { type: "mate", value: -2 },
      pvUci: ["f2f3", "e7e5", "g2g4", "d8h4"],
    });
  });

  it("parses multipv ranks 1 through 5 and defaults omitted multipv to 1", () => {
    for (let rank = 1; rank <= 5; rank++) {
      const parsed = parseUciInfoLine(
        `info depth 12 multipv ${rank} score cp ${50 - rank * 10} pv e2e4 e7e5`
      );
      expect(parsed?.multipv).toBe(rank);
    }

    const omittedMultiPv = parseUciInfoLine(
      "info depth 10 score cp 15 pv d2d4 d7d5"
    );
    expect(omittedMultiPv?.multipv).toBe(1);
  });

  it("ignores upperbound and lowerbound aspiration lines", () => {
    expect(
      parseUciInfoLine(
        "info depth 16 seldepth 21 multipv 1 score cp 64 upperbound nodes 99000 pv e2e4 e7e5"
      )
    ).toBeNull();
    expect(
      parseUciInfoLine(
        "info depth 16 seldepth 21 multipv 1 score cp -40 lowerbound nodes 99000 pv d2d4 d7d5"
      )
    ).toBeNull();
  });

  it("returns null for non-pv info lines, string info, or non-info lines", () => {
    expect(
      parseUciInfoLine("info string NNUE evaluation using nn-61e7af4bb97d.nnue")
    ).toBeNull();
    expect(
      parseUciInfoLine("info depth 14 currmove e2e4 currmovenumber 1")
    ).toBeNull();
    expect(
      parseUciInfoLine("info depth 14 seldepth 18 score cp 20 nodes 5000")
    ).toBeNull();
    expect(parseUciInfoLine("info depth 14 score cp 20 pv")).toBeNull();
    expect(parseUciInfoLine("bestmove e2e4 ponder e7e5")).toBeNull();
    expect(parseUciInfoLine("")).toBeNull();
  });
});

describe("parseBestMoveLine", () => {
  it("parses bestmove with and without ponder", () => {
    expect(parseBestMoveLine("bestmove e2e4 ponder e7e5")).toEqual({
      bestMoveUci: "e2e4",
      ponderUci: "e7e5",
    });
    expect(parseBestMoveLine("bestmove g1f3")).toEqual({
      bestMoveUci: "g1f3",
    });
    expect(parseBestMoveLine("bestmove a7a8q ponder b8c6")).toEqual({
      bestMoveUci: "a7a8q",
      ponderUci: "b8c6",
    });
  });

  it("handles terminal bestmove (none) and ignores non-bestmove lines", () => {
    expect(parseBestMoveLine("bestmove (none)")).toEqual({
      bestMoveUci: "(none)",
    });
    expect(parseBestMoveLine("info depth 12 score cp 0 pv e2e4")).toBeNull();
    expect(parseBestMoveLine("uciok")).toBeNull();
  });
});

describe("normalizeUciScoreToWhite", () => {
  it("keeps score sign when White is to move", () => {
    expect(normalizeUciScoreToWhite({ type: "cp", value: 145 }, "w")).toEqual({
      cp: 145,
      mate: null,
    });
    expect(normalizeUciScoreToWhite({ type: "cp", value: -80 }, "w")).toEqual({
      cp: -80,
      mate: null,
    });
    expect(normalizeUciScoreToWhite({ type: "mate", value: 4 }, "w")).toEqual({
      cp: null,
      mate: 4,
    });
  });

  it("negates score when Black is to move and avoids -0", () => {
    expect(normalizeUciScoreToWhite({ type: "cp", value: 145 }, "b")).toEqual({
      cp: -145,
      mate: null,
    });
    expect(normalizeUciScoreToWhite({ type: "cp", value: -80 }, "b")).toEqual({
      cp: 80,
      mate: null,
    });
    expect(normalizeUciScoreToWhite({ type: "mate", value: 2 }, "b")).toEqual({
      cp: null,
      mate: -2,
    });
    expect(normalizeUciScoreToWhite({ type: "mate", value: -3 }, "b")).toEqual(
      {
        cp: null,
        mate: 3,
      }
    );

    const zeroBlack = normalizeUciScoreToWhite({ type: "cp", value: 0 }, "b");
    expect(Object.is(zeroBlack.cp, 0)).toBe(true);
  });
});

describe("uciPvToSan", () => {
  it("converts a UCI PV line into SAN moves", () => {
    const sans = uciPvToSan(START_FEN, [
      "e2e4",
      "e7e5",
      "g1f3",
      "b8c6",
      "f1b5",
    ]);
    expect(sans).toEqual(["e4", "e5", "Nf3", "Nc6", "Bb5"]);
  });

  it("handles promotions and castling", () => {
    const promoFen = "4k3/P7/8/8/8/8/8/4K2R w K - 0 1";
    expect(uciPvToSan(promoFen, ["a7a8q", "e8d7", "e1g1"])).toEqual([
      "a8=Q+",
      "Kd7",
      "O-O",
    ]);
  });

  it("stops cleanly on an invalid or illegal move", () => {
    const sans = uciPvToSan(START_FEN, ["e2e4", "e7e5", "e1e5", "b8c6"]);
    expect(sans).toEqual(["e4", "e5"]);
  });

  it("returns empty array for invalid FEN or empty move list", () => {
    expect(uciPvToSan("invalid-fen", ["e2e4"])).toEqual([]);
    expect(uciPvToSan(START_FEN, [])).toEqual([]);
  });
});

describe("StockfishClient", () => {
  it("initializes UCI, collects MultiPV=3 lines, normalizes evals, and converts SAN", async () => {
    let workerInstance!: MockWorkerTransport;

    const client = new StockfishClient({
      createWorker: () => {
        workerInstance = new MockWorkerTransport((cmd, w) => {
          if (cmd === "uci") {
            queueMicrotask(() => w.emitMessage("id name Stockfish 19\nuciok"));
          } else if (cmd === "isready") {
            queueMicrotask(() => w.emitMessage("readyok"));
          } else if (cmd.startsWith("go depth ")) {
            queueMicrotask(() => {
              // Lower depth lines that should be superseded by depth 16
              w.emitMessage(
                "info depth 10 multipv 1 score cp 12 pv d2d4 d7d5"
              );
              // Bound line that should be ignored
              w.emitMessage(
                "info depth 16 multipv 1 score cp 99 upperbound pv e2e4"
              );
              // Final depth 16 lines out of order (3, 1, 2)
              w.emitMessage(
                "info depth 16 seldepth 20 multipv 3 score cp 10 pv c2c4 e7e5"
              );
              w.emitMessage(
                "info depth 16 seldepth 22 multipv 1 score cp 35 pv e2e4 e7e5 g1f3"
              );
              w.emitMessage(
                "info depth 16 seldepth 21 multipv 2 score cp 25 pv d2d4 d7d5 c2c4"
              );
              w.emitMessage("bestmove e2e4 ponder e7e5");
            });
          }
        });
        return workerInstance;
      },
    });

    const result = await client.analyzePosition(START_FEN, {
      depth: 16,
      multiPv: 3,
    });

    expect(workerInstance.commands).toEqual([
      "uci",
      "setoption name MultiPV value 3",
      "isready",
      `position fen ${START_FEN}`,
      "go depth 16",
    ]);

    expect(result).toEqual({
      fen: START_FEN,
      depth: 16,
      bestMoveUci: "e2e4",
      lines: [
        {
          rank: 1,
          evalCp: 35,
          mate: null,
          uciMoves: ["e2e4", "e7e5", "g1f3"],
          sanMoves: ["e4", "e5", "Nf3"],
        },
        {
          rank: 2,
          evalCp: 25,
          mate: null,
          uciMoves: ["d2d4", "d7d5", "c2c4"],
          sanMoves: ["d4", "d5", "c4"],
        },
        {
          rank: 3,
          evalCp: 10,
          mate: null,
          uciMoves: ["c2c4", "e7e5"],
          sanMoves: ["c4", "e5"],
        },
      ],
    });

    client.dispose();
    expect(workerInstance.terminated).toBe(true);
  });

  it("negates scores to White perspective when Black is to move", async () => {
    const client = new StockfishClient({
      createWorker: () =>
        new MockWorkerTransport((cmd, w) => {
          if (cmd === "uci") queueMicrotask(() => w.emitMessage("uciok"));
          else if (cmd === "isready")
            queueMicrotask(() => w.emitMessage("readyok"));
          else if (cmd.startsWith("go ")) {
            queueMicrotask(() => {
              // Black is to move; Stockfish says -45 cp (Black slightly worse = White +45 cp)
              w.emitMessage(
                "info depth 12 multipv 1 score cp -45 pv e7e5 g1f3"
              );
              w.emitMessage(
                "info depth 12 multipv 2 score mate 2 pv c7c5 d2d4"
              );
              w.emitMessage("bestmove e7e5");
            });
          }
        }),
    });

    const result = await client.analyzePosition(AFTER_E4_FEN, {
      depth: 12,
      multiPv: 2,
    });

    expect(result.lines[0].evalCp).toBe(45);
    expect(result.lines[0].mate).toBeNull();
    expect(result.lines[0].sanMoves).toEqual(["e5", "Nf3"]);
    expect(result.lines[1].evalCp).toBeNull();
    expect(result.lines[1].mate).toBe(-2);

    client.dispose();
  });

  it("queues concurrent analyzePosition calls sequentially", async () => {
    const goLog: string[] = [];
    let inFlight = false;

    const client = new StockfishClient({
      createWorker: () =>
        new MockWorkerTransport((cmd, w) => {
          if (cmd === "uci") queueMicrotask(() => w.emitMessage("uciok"));
          else if (cmd === "isready")
            queueMicrotask(() => w.emitMessage("readyok"));
          else if (cmd.startsWith("position fen ")) {
            goLog.push(cmd);
          } else if (cmd.startsWith("go ")) {
            expect(inFlight).toBe(false);
            inFlight = true;
            setTimeout(() => {
              inFlight = false;
              const lastPos = goLog[goLog.length - 1];
              if (lastPos.includes(START_FEN)) {
                w.emitMessage("info depth 12 multipv 1 score cp 30 pv e2e4");
                w.emitMessage("bestmove e2e4");
              } else {
                w.emitMessage("info depth 12 multipv 1 score cp -20 pv e7e5");
                w.emitMessage("bestmove e7e5");
              }
            }, 10);
          }
        }),
    });

    const [r1, r2] = await Promise.all([
      client.analyzePosition(START_FEN, { depth: 12, multiPv: 1 }),
      client.analyzePosition(AFTER_E4_FEN, { depth: 12, multiPv: 1 }),
    ]);

    expect(goLog).toEqual([
      `position fen ${START_FEN}`,
      `position fen ${AFTER_E4_FEN}`,
    ]);
    expect(r1.bestMoveUci).toBe("e2e4");
    expect(r2.bestMoveUci).toBe("e7e5");
    expect(r2.lines[0].evalCp).toBe(20);

    client.dispose();
  });

  it("supports AbortSignal cancellation and recovers cleanly for the next call", async () => {
    const commands: string[] = [];
    let activeW!: MockWorkerTransport;

    const client = new StockfishClient({
      createWorker: () => {
        activeW = new MockWorkerTransport((cmd, w) => {
          commands.push(cmd);
          if (cmd === "uci") queueMicrotask(() => w.emitMessage("uciok"));
          else if (cmd === "isready")
            queueMicrotask(() => w.emitMessage("readyok"));
          else if (cmd === "stop") {
            queueMicrotask(() => w.emitMessage("bestmove e2e4"));
          } else if (cmd.startsWith("go ")) {
            // Only complete automatically on the second search
            if (commands.filter((c) => c.startsWith("go ")).length === 2) {
              queueMicrotask(() => {
                w.emitMessage("info depth 12 multipv 1 score cp -25 pv c7c5");
                w.emitMessage("bestmove c7c5");
              });
            }
          }
        });
        return activeW;
      },
    });

    // Pre-aborted signal rejects immediately without touching worker
    const preAborted = new AbortController();
    preAborted.abort();
    await expect(
      client.analyzePosition(START_FEN, {
        depth: 12,
        multiPv: 1,
        signal: preAborted.signal,
      })
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(commands).toEqual([]);

    // Mid-search abort sends `stop` and rejects with AbortError
    const controller = new AbortController();
    const firstPromise = client.analyzePosition(START_FEN, {
      depth: 16,
      multiPv: 1,
      signal: controller.signal,
    });

    // Wait until `go depth 16` has been issued
    await vi.waitFor(() => {
      expect(commands).toContain("go depth 16");
    });

    controller.abort();
    await expect(firstPromise).rejects.toMatchObject({ name: "AbortError" });
    expect(commands).toContain("stop");

    // Subsequent call still works cleanly
    const secondResult = await client.analyzePosition(AFTER_E4_FEN, {
      depth: 12,
      multiPv: 1,
    });
    expect(secondResult.bestMoveUci).toBe("c7c5");
    expect(secondResult.lines[0].evalCp).toBe(25);

    client.dispose();
  });

  it("enforces positionTimeoutMs when the engine hangs", async () => {
    const client = new StockfishClient({
      positionTimeoutMs: 40,
      createWorker: () =>
        new MockWorkerTransport((cmd, w) => {
          if (cmd === "uci") queueMicrotask(() => w.emitMessage("uciok"));
          else if (cmd === "isready")
            queueMicrotask(() => w.emitMessage("readyok"));
          // Intentionally never emits bestmove on `go`
        }),
    });

    await expect(
      client.analyzePosition(START_FEN, { depth: 16, multiPv: 1 })
    ).rejects.toThrow(/timed out/i);

    client.dispose();
  });

  it("rejects active and subsequent calls after dispose()", async () => {
    let worker!: MockWorkerTransport;
    const client = new StockfishClient({
      createWorker: () => {
        worker = new MockWorkerTransport((cmd, w) => {
          if (cmd === "uci") queueMicrotask(() => w.emitMessage("uciok"));
          else if (cmd === "isready")
            queueMicrotask(() => w.emitMessage("readyok"));
        });
        return worker;
      },
    });

    const pending = client.analyzePosition(START_FEN, {
      depth: 12,
      multiPv: 1,
    });

    await vi.waitFor(() => {
      expect(worker?.commands).toContain("go depth 12");
    });

    client.dispose();
    await expect(pending).rejects.toThrow(/disposed/i);
    expect(worker.terminated).toBe(true);

    await expect(
      client.analyzePosition(START_FEN, { depth: 12, multiPv: 1 })
    ).rejects.toThrow(/disposed/i);
  });
});
