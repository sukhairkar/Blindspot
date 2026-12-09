import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { Chess } from "chess.js";

const UCI_MOVE_REGEX = /^[a-h][1-8][a-h][1-8][nbrq]?$/i;

function normalizeZero(v) {
  return v === 0 ? 0 : v;
}

function parseStrictInt(token) {
  if (token === undefined || !/^[+-]?\d+$/.test(token)) return undefined;
  const n = Number.parseInt(token, 10);
  return Number.isNaN(n) ? undefined : normalizeZero(n);
}

function parseInfoLine(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith("info ") || trimmed.startsWith("info string")) {
    return null;
  }
  const tokens = trimmed.split(/\s+/);
  let depth;
  let multipv;
  let score;
  let wdl;
  let pvUci = [];

  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === "upperbound" || t === "lowerbound") return null;
    if (t === "pv") {
      pvUci = tokens.slice(i + 1).filter(Boolean);
      break;
    }
    if (t === "depth") depth = parseStrictInt(tokens[++i]);
    else if (t === "multipv") multipv = parseStrictInt(tokens[++i]);
    else if (t === "wdl") {
      const w = parseStrictInt(tokens[++i]);
      const d = parseStrictInt(tokens[++i]);
      const l = parseStrictInt(tokens[++i]);
      if (w !== undefined && d !== undefined && l !== undefined) {
        wdl = [w, d, l];
      }
    } else if (t === "score") {
      const st = tokens[++i];
      const sv = parseStrictInt(tokens[++i]);
      if ((st === "cp" || st === "mate") && sv !== undefined) {
        score = { type: st, value: sv };
      }
    }
  }

  if (depth === undefined || !score || pvUci.length === 0) return null;
  return { multipv: multipv ?? 1, depth, score, wdl, pvUci };
}

function uciPvToSan(fen, uciMoves) {
  if (!uciMoves.length) return [];
  let chess;
  try {
    chess = new Chess(fen);
  } catch {
    return [];
  }
  const sans = [];
  for (const raw of uciMoves) {
    const uci = raw.trim();
    if (!UCI_MOVE_REGEX.test(uci)) break;
    const from = uci.slice(0, 2).toLowerCase();
    const to = uci.slice(2, 4).toLowerCase();
    const promotion = uci.length === 5 ? uci[4].toLowerCase() : undefined;
    try {
      const m = chess.move(promotion ? { from, to, promotion } : { from, to });
      if (!m) break;
      sans.push(m.san);
    } catch {
      break;
    }
  }
  return sans;
}

function findNativeStockfishBinary(rootDir) {
  const directCandidates = [
    path.resolve(rootDir, "bin", "stockfish.exe"),
    path.resolve(rootDir, "bin", "stockfish"),
    path.resolve(
      rootDir,
      "stockfish-windows-x86-64-universal",
      "stockfish",
      "stockfish-windows-x86-64-universal.exe"
    ),
  ];

  for (const candidate of directCandidates) {
    if (fs.existsSync(candidate)) return candidate;
  }

  // Scan top-level `stockfish*` folders (e.g. extracted ZIPs like stockfish-windows-x86-64-avx2)
  try {
    const entries = fs.readdirSync(rootDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || !entry.name.toLowerCase().startsWith("stockfish")) {
        continue;
      }
      const dirPath = path.join(rootDir, entry.name);
      const searchDirs = [dirPath, path.join(dirPath, "stockfish")];
      for (const sub of searchDirs) {
        if (!fs.existsSync(sub)) continue;
        for (const f of fs.readdirSync(sub, { withFileTypes: true })) {
          if (
            f.isFile() &&
            f.name.toLowerCase().startsWith("stockfish") &&
            (f.name.toLowerCase().endsWith(".exe") || !f.name.includes("."))
          ) {
            return path.join(sub, f.name);
          }
        }
      }
    }
  } catch {
    // Ignore directory scan errors
  }

  return null;
}

function resolveEngineSpec(rootDir) {
  const envPath = process.env.STOCKFISH_PATH?.trim();
  if (envPath && fs.existsSync(envPath)) {
    return { mode: "native", command: envPath, args: [] };
  }

  const nativeBin = findNativeStockfishBinary(rootDir);
  if (nativeBin) {
    return { mode: "native", command: nativeBin, args: [] };
  }

  const fullWasmJs = path.resolve(
    rootDir,
    "node_modules",
    "stockfish",
    "bin",
    "stockfish-19-single.js"
  );
  if (fs.existsSync(fullWasmJs)) {
    return {
      mode: "full-nnue-wasm",
      command: process.execPath,
      args: [fullWasmJs],
    };
  }

  return null;
}

class LocalUciWorker {
  constructor(spec) {
    this.spec = spec;
    this.proc = null;
    this.buffer = "";
    this.uciInitialized = false;
    this.supportsWdl = false;
    this.wdlConfigured = false;
    this.currentMultiPv = null;
    this.queue = Promise.resolve();
    this.waiter = null;
    this.search = null;
    this.inFlight = 0;
  }

  ensureSpawned() {
    if (this.proc) return;
    this.proc = spawn(this.spec.command, this.spec.args, {
      stdio: ["pipe", "pipe", "pipe"],
    });
    this.buffer = "";
    this.uciInitialized = false;
    this.supportsWdl = false;
    this.wdlConfigured = false;
    this.currentMultiPv = null;

    this.proc.stdout.on("data", (chunk) => {
      this.buffer += chunk.toString();
      const lines = this.buffer.split(/\r?\n/);
      this.buffer = lines.pop() ?? "";
      for (const raw of lines) {
        const line = raw.trim();
        if (line) this.handleLine(line);
      }
    });

    this.proc.on("exit", () => {
      this.proc = null;
      this.uciInitialized = false;
      if (this.waiter) {
        clearTimeout(this.waiter.timeoutId);
        const w = this.waiter;
        this.waiter = null;
        w.reject(new Error("Engine process exited unexpectedly"));
      }
      if (this.search && !this.search.settled) {
        clearTimeout(this.search.timeoutId);
        const s = this.search;
        this.search = null;
        s.settled = true;
        s.reject(new Error("Engine process exited during search"));
      }
    });
  }

  send(cmd) {
    if (!this.proc || !this.proc.stdin.writable) {
      throw new Error("Engine process not writable");
    }
    this.proc.stdin.write(`${cmd}\n`);
  }

  waitFor(target, timeoutMs = 30000) {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        if (this.waiter?.target === target) {
          this.waiter = null;
          this.dispose();
          reject(new Error(`Timed out waiting for ${target}`));
        }
      }, timeoutMs);
      this.waiter = { target, resolve, reject, timeoutId };
    });
  }

  handleLine(line) {
    if (
      this.waiter?.target === "uciok" &&
      line.startsWith("option name UCI_ShowWDL")
    ) {
      this.supportsWdl = true;
      return;
    }

    if (this.waiter && line === this.waiter.target) {
      clearTimeout(this.waiter.timeoutId);
      const w = this.waiter;
      this.waiter = null;
      w.resolve();
      return;
    }

    const s = this.search;
    if (!s || s.settled) return;

    if (line.startsWith("info ")) {
      const parsed = parseInfoLine(line);
      if (!parsed) return;
      if (parsed.multipv >= 1 && parsed.multipv <= s.multiPv) {
        const prev = s.linesByRank.get(parsed.multipv);
        if (!prev || parsed.depth >= prev.depth) {
          s.linesByRank.set(parsed.multipv, parsed);
        }
        if (parsed.depth > s.maxDepth) {
          s.maxDepth = parsed.depth;
        }
      }
      return;
    }

    if (line.startsWith("bestmove ")) {
      clearTimeout(s.timeoutId);
      this.search = null;
      s.settled = true;

      const bestToken = line.split(/\s+/)[1] ?? "";
      const sorted = Array.from(s.linesByRank.values()).sort(
        (a, b) => a.multipv - b.multipv
      );

      const lines = sorted.map((raw) => {
        const signedVal = normalizeZero(
          s.sideToMove === "b" ? -raw.score.value : raw.score.value
        );
        const wdl = raw.wdl
          ? s.sideToMove === "b"
            ? [raw.wdl[2], raw.wdl[1], raw.wdl[0]]
            : [raw.wdl[0], raw.wdl[1], raw.wdl[2]]
          : undefined;
        return {
          rank: raw.multipv,
          evalCp: raw.score.type === "cp" ? signedVal : null,
          mate: raw.score.type === "mate" ? signedVal : null,
          ...(wdl ? { wdl } : {}),
          uciMoves: raw.pvUci,
          sanMoves: uciPvToSan(s.fen, raw.pvUci),
        };
      });

      const resolvedBest =
        bestToken && bestToken !== "(none)"
          ? bestToken
          : lines[0]?.uciMoves[0] ?? "";

      if (
        resolvedBest &&
        lines.length > 1 &&
        lines[0]?.uciMoves[0]?.toLowerCase() !== resolvedBest.toLowerCase()
      ) {
        const matchIdx = lines.findIndex(
          (l) => l.uciMoves[0]?.toLowerCase() === resolvedBest.toLowerCase()
        );
        if (matchIdx > 0) {
          const [matched] = lines.splice(matchIdx, 1);
          lines.unshift(matched);
          lines.forEach((l, idx) => {
            l.rank = idx + 1;
          });
        }
      }

      s.resolve({
        fen: s.fen,
        depth: s.maxDepth > 0 ? s.maxDepth : s.depth,
        bestMoveUci: resolvedBest,
        lines,
      });
    }
  }

  analyze(fen, { depth, multiPv, movetimeMs, signal }) {
    this.inFlight++;
    const task = this.queue.then(async () => {
      if (signal?.aborted) {
        const err = new Error("Aborted");
        err.name = "AbortError";
        throw err;
      }

      this.ensureSpawned();
      let needReady = false;
      if (!this.uciInitialized) {
        this.send("uci");
        await this.waitFor("uciok");
        this.uciInitialized = true;
        if (this.spec.mode === "native") {
          this.send("setoption name Hash value 64");
        }
        this.send("setoption name Skill Level value 20");
        this.send("setoption name UCI_LimitStrength value false");
        needReady = true;
      }
      if (this.supportsWdl && !this.wdlConfigured) {
        this.send("setoption name UCI_ShowWDL value true");
        this.wdlConfigured = true;
        needReady = true;
      }
      if (this.currentMultiPv !== multiPv) {
        this.send(`setoption name MultiPV value ${multiPv}`);
        this.currentMultiPv = multiPv;
        needReady = true;
      }
      if (needReady) {
        this.send("isready");
        await this.waitFor("readyok");
      }

      if (signal?.aborted) {
        const err = new Error("Aborted");
        err.name = "AbortError";
        throw err;
      }

      const sideToMove = fen.trim().split(/\s+/)[1] === "b" ? "b" : "w";

      return await new Promise((resolve, reject) => {
        const searchObj = {
          fen,
          depth,
          multiPv,
          sideToMove,
          linesByRank: new Map(),
          maxDepth: 0,
          settled: false,
          resolve,
          reject,
          timeoutId: setTimeout(() => {
            if (this.search !== searchObj) return;
            this.search = null;
            searchObj.settled = true;
            try {
              this.send("stop");
            } catch {}
            this.dispose();
            reject(new Error("Engine search timed out"));
          }, 30000),
        };

        const onAbort = () => {
          if (this.search !== searchObj) return;
          if (!searchObj.settled) {
            clearTimeout(searchObj.timeoutId);
            searchObj.settled = true;
            this.search = null;
            try {
              this.send("stop");
            } catch {}
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          }
        };

        if (signal) {
          signal.addEventListener("abort", onAbort, { once: true });
        }

        this.search = searchObj;
        this.send(`position fen ${fen}`);
        const mtClause =
          movetimeMs && movetimeMs > 0
            ? ` movetime ${Math.round(movetimeMs)}`
            : "";
        this.send(`go depth ${depth}${mtClause}`);
      });
    });

    this.queue = task
      .catch(() => undefined)
      .finally(() => {
        this.inFlight = Math.max(0, this.inFlight - 1);
      });
    return task;
  }

  dispose() {
    if (this.proc) {
      try {
        this.proc.kill();
      } catch {}
      this.proc = null;
    }
    this.uciInitialized = false;
  }
}

class LocalEnginePool {
  constructor(spec) {
    this.spec = spec;
    const cpuCount = os.cpus().length || 4;
    this.concurrency = Math.max(2, Math.min(6, Math.max(2, cpuCount - 1)));
    this.workers = [];
  }

  acquireWorker() {
    for (const w of this.workers) {
      if (w.inFlight === 0) return w;
    }
    if (this.workers.length < this.concurrency) {
      const w = new LocalUciWorker(this.spec);
      this.workers.push(w);
      return w;
    }
    let best = this.workers[0];
    for (let i = 1; i < this.workers.length; i++) {
      if (this.workers[i].inFlight < best.inFlight) best = this.workers[i];
    }
    return best;
  }

  analyze(fen, options) {
    return this.acquireWorker().analyze(fen, options);
  }

  dispose() {
    for (const w of this.workers) w.dispose();
    this.workers = [];
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

export function localEnginePlugin(rootDir = process.cwd()) {
  let pool = null;

  const getPool = () => {
    const spec = resolveEngineSpec(rootDir);
    if (!spec) return null;
    if (!pool || pool.spec.command !== spec.command) {
      if (pool) pool.dispose();
      pool = new LocalEnginePool(spec);
    }
    return pool;
  };

  const attachMiddleware = (middlewares, httpServer) => {
    httpServer?.once("close", () => {
      if (pool) {
        pool.dispose();
        pool = null;
      }
    });

    middlewares.use("/api/engine/health", (req, res, next) => {
      if (req.method !== "GET") return next();
      const activePool = getPool();
      res.setHeader("Content-Type", "application/json");
      if (!activePool) {
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: false }));
        return;
      }
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          ok: true,
          mode: activePool.spec.mode,
          concurrency: activePool.concurrency,
        })
      );
    });

    middlewares.use("/api/engine/analyze", async (req, res, next) => {
      if (req.method !== "POST") return next();
      const activePool = getPool();
      if (!activePool) {
        res.statusCode = 503;
        res.end(JSON.stringify({ error: "Local engine unavailable" }));
        return;
      }

      const controller = new AbortController();
      res.on("close", () => {
        if (!res.writableFinished) {
          controller.abort();
        }
      });

      try {
        const body = await readJsonBody(req);
        const fen = typeof body.fen === "string" ? body.fen : "";
        const depth = Number(body.depth) || 16;
        const multiPv = Number(body.multiPv) || 3;
        const movetimeMs =
          typeof body.movetimeMs === "number" ? body.movetimeMs : undefined;

        const result = await activePool.analyze(fen, {
          depth,
          multiPv,
          movetimeMs,
          signal: controller.signal,
        });

        res.setHeader("Content-Type", "application/json");
        res.statusCode = 200;
        res.end(JSON.stringify(result));
      } catch (err) {
        if (controller.signal.aborted) {
          res.statusCode = 499;
          res.end();
          return;
        }
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            error: err instanceof Error ? err.message : String(err),
          })
        );
      }
    });
  };

  return {
    name: "blindspot-local-engine",
    configureServer(server) {
      attachMiddleware(server.middlewares, server.httpServer);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares, server.httpServer);
    },
  };
}
