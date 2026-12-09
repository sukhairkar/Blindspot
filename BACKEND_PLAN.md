# Plan 2: Blindspot — Backend & Core Analysis Engine Implementation Plan

> **Scope & Cross-Plan Alignment (3-Plan Structure):**
> - **Plan 1 (Done):** Brand Name & Logo — **Blindspot** (assets in `assets/`)
> - **Plan 2 (This Document):** Client-Side "Backend" & Core Engine — Stockfish WASM Web Worker, PGN/Chess.com/Lichess ingestion, ECO opening book, IndexedDB caching, win%/accuracy/Elo math, 10-tier move classification, tactical detector, rule-based coach, headless service facade, and unit tests.
> - **Plan 3 (In Progress in Frontend Chat `25738ad9`):** Frontend UI — Vite + React + Tailwind shell, `src/types.ts`, `src/components/*`, `src/screens/*`, `src/store/*`, `src/mock/*`, `src/data/useReview.ts`, `src/icons/*`.

---

## 1. Architecture & Contract Alignment with Plan 3

Blindspot runs **100% client-side in the browser** with zero backend servers and zero paid APIs. Plan 2 builds the entire headless analysis engine and data layer so Plan 3's `src/data/useReview.ts` can swap from mock data to real Stockfish analysis in a single integration step.

### 1.1 Canonical Data Contract (Locked with Plan 3's `src/types.ts`)
Plan 2 outputs must conform **verbatim** to Plan 3's `src/types.ts`:

```ts
export type Classification =
  | "brilliant" | "great" | "best" | "excellent" | "good"
  | "book" | "inaccuracy" | "mistake" | "miss" | "blunder";

export interface EngineLine {
  rank: number;
  evalCp: number | null; // White perspective (+ = White better, - = Black better)
  mate: number | null;   // White perspective (+ = White mates in N, - = Black mates in N)
  san: string[];
}

export interface AnalyzedMove {
  ply: number;           // 1-indexed half-move
  san: string;
  uci: string;
  color: "w" | "b";
  fenBefore: string;
  fenAfter: string;
  classification: Classification;
  evalAfter: { cp: number | null; mate: number | null }; // White perspective
  bestMoveSan: string;
  bestMoveUci: string;
  lines: EngineLine[];   // top N (default 3) from fenBefore
  coachText?: string;    // explanation for inaccuracy/mistake/miss/blunder (plus optional praise)
  openingName?: string;
  isKeyMoment: boolean;
}

export interface PlayerSummary {
  name: string;
  avatarUrl?: string;
  rating?: number;
  accuracy: number;
  gameRating: number;    // Estimated performance Elo
  counts: Record<Classification, number>;
}

export interface GameReview {
  white: PlayerSummary;
  black: PlayerSummary;
  result: string;
  coachSummary: string;
  moves: AnalyzedMove[];
}
```

Additional backend-only metadata (e.g., `pgnHash`, `leftBookAtPly`, `leftBookBy`, `AnalysisProgress`, `RemoteGameSummary`, `EngineSettings`) lives in `src/types/backend.ts` so `src/types.ts` remains untouched by Plan 2.

```text
+-----------------------------------------------------------------------------+
|                PLAN 3: UI LAYER (Owned by Frontend Chat)                    |
|   src/screens/* | src/components/* | src/store/* | src/data/useReview.ts    |
+--------------------------------------+--------------------------------------+
                                       | calls reviewService (swap 1 import)
                                       v
+-----------------------------------------------------------------------------+
|                PLAN 2: HEADLESS SERVICE FACADE (src/state/reviewService.ts) |
|  analyzePgnGame | importChessComGames | importLichessGames | validateRetry  |
+------+--------------------+--------------------+--------------------+-------+
       |                    |                    |                    |
       v                    v                    v                    v
+--------------+   +-----------------+   +---------------+   +----------------+
| src/import/  |   | src/openings/   |   | src/storage/  |   | src/analysis/  |
| - pgnParser  |   | - ecoBook       |   | - idbCache    |   | - pipeline     |
| - chessCom   |   |   (Lichess ECO) |   |   (IndexedDB) |   | - winProb      |
| - lichess    |   +-----------------+   +---------------+   | - accuracy     |
+--------------+                                             | - ratingEst    |
                                                             +-------+--------+
                                                                     |
                         +-------------------------------------------+
                         |                                           |
                         v                                           v
              +---------------------+                     +--------------------+
              | src/engine/         |                     | src/classification/|
              | - stockfish.worker  |                     | - material         |
              | - uciParser         |                     | - classifyMove     |
              | - stockfishClient   |                     +---------+----------+
              +---------------------+                               |
                                                                    v
                                                          +--------------------+
                                                          | src/coach/         |
                                                          | - tacticsDetector  |
                                                          | - coachGenerator   |
                                                          +--------------------+
```

### 1.2 Key Architectural Decisions
1. **Perspective Normalization:** Stockfish UCI `score cp` / `score mate` is always relative to the **side to move**. `uciParser` / `stockfishClient` normalizes every eval to **White's perspective** (`+` = White advantage, `-` = Black advantage) before storing in `EngineLine` / `evalAfter`, matching Plan 3's EvalBar and EvalGraph. Win% loss is then computed from the **mover's perspective**.
2. **Stockfish WASM Compatibility:** Default to single-threaded Stockfish WASM (`stockfish-nnue-16-single` / `stockfish.js`) so the app runs on any static host without COOP/COEP `SharedArrayBuffer` headers, with optional upgrade to multi-threaded WASM if `self.crossOriginIsolated` is true.
3. **Cache Keying:** IndexedDB records in `analysisCache.ts` are keyed by `${pgnHash}:d${depth}:pv${multiPv}` (SHA-256 of normalized PGN moves + start FEN), so changing depth (`12 | 16 | 20`) or lines (`1..5`) never serves stale cached results.
4. **Configurable MultiPV & Depth:** Support `depth: 12 | 16 | 20` (default `16`) and `multiPv: 1..5` (default `3`), matching Plan 3's settings drawer.
5. **Single Source of Truth for Thresholds:** Every classification threshold, win% constant, accuracy parameter, and Elo anchor lives in `src/config/analysisConfig.ts` and is documented in `README.md`.

---

## 2. File Ownership Boundary (Plan 2 vs Plan 3)

To ensure Plan 2 (Swarm) never overwrites Plan 3's frontend files:

- **Owned by Plan 3 (DO NOT modify in Plan 2):**
  - `index.html`, `src/App.tsx`, `src/main.tsx`, `src/index.css`
  - `src/types.ts` (read-only contract for Plan 2)
  - `src/components/*`, `src/screens/*`, `src/store/*`, `src/mock/*`, `src/icons/*`, `src/data/useReview.ts`
- **Owned by Plan 2 (Exclusive to Backend Swarm):**
  - `vitest.config.ts`
  - `public/stockfish/*`
  - `src/config/analysisConfig.ts`
  - `src/types/backend.ts`
  - `src/engine/*` (`uciParser.ts`, `stockfish.worker.ts`, `stockfishClient.ts`)
  - `src/openings/*` (`data/*.json` from Lichess `chess-openings`, `openingBook.ts`)
  - `src/storage/*` (`analysisCache.ts`)
  - `src/import/*` (`pgnParser.ts`, `chessComApi.ts`, `lichessApi.ts`)
  - `src/analysis/*` (`winProbability.ts`, `accuracy.ts`, `ratingEstimator.ts`, `analysisPipeline.ts`)
  - `src/classification/*` (`material.ts`, `classifyMove.ts`)
  - `src/coach/*` (`tacticsDetector.ts`, `coachGenerator.ts`)
  - `src/state/reviewService.ts` (clean headless API for `useReview.ts` wiring)
  - `src/__tests__/*` (unit & integration tests)
- **Shared Files (Coordinate in Milestone 0):**
  - `package.json` / `tsconfig.json`: Inspect whatever Plan 3 has already scaffolded, and **only append** backend dependencies (`stockfish`, `vitest`, `fake-indexeddb`) and test scripts without touching frontend dependencies or Tailwind config.
  - `README.md`: Append/maintain backend & threshold documentation section alongside Plan 3's swap instructions.

---

## 3. Core Algorithms & Tunable Config (`src/config/analysisConfig.ts`)

### 3.1 Win Probability (`src/analysis/winProbability.ts`)
- **Formula:**
  ```ts
  winPct = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1)
  ```
- **Mate Handling:**
  - Winning mate (`mate > 0` for side) -> `winPct = 100` (comparison score `10000 - mate * 10` so faster mates outrank slower mates).
  - Losing mate (`mate < 0` for side) -> `winPct = 0` (comparison score `-10000 - mate * 10`).
- **Win% Loss per Move:**
  ```ts
  winPctBefore = moverWinPct(evalBeforeBest, moverColor)
  winPctAfter  = moverWinPct(evalAfterPlayed, moverColor)
  winPercentDrop = Math.max(0, winPctBefore - winPctAfter)
  ```

### 3.2 Move Classification (`src/classification/classifyMove.ts`)
Evaluated in deterministic precedence order:

| Class | Rule / Condition (all thresholds in `analysisConfig.ts`) |
| :--- | :--- |
| **`book`** | Continuous opening prefix from ply 1 matches bundled Lichess ECO dataset. |
| **`miss`** | Previous opponent move was `mistake`/`blunder` (`prevOppWinDrop >= 10%`), creating an unseized advantage (`bestWinPct - playedWinPct >= 12%` and `winPercentDrop >= 10%`). |
| **`brilliant`** | Piece sacrifice (net material given up >= 3 pawns, not a trivial equal recapture, not already winning > `+800cp`), remains best or near-best (`winPercentDrop <= 2.5%`), and `winPctAfter >= 45%` (or improves a losing position). |
| **`great`** | Matches top move (or `winPercentDrop <= 1.5%`) **AND** either: (a) only good move (`bestWinPct - secondBestWinPct >= 12%`), or (b) turns the game around (`winPctBefore < 45% && winPctAfter >= 52%`). |
| **`best`** | Matches engine's `rank === 1` UCI move (or `winPercentDrop <= 0.5%` on equal mates). |
| **`excellent`** | `winPercentDrop <= 2.0%` |
| **`good`** | `winPercentDrop <= 5.0%` |
| **`inaccuracy`** | `winPercentDrop <= 10.0%` |
| **`mistake`** | `winPercentDrop <= 20.0%` |
| **`blunder`** | `winPercentDrop > 20.0%` (or drops forced mate to non-winning/losing). |

- **`isKeyMoment`:** `true` when `classification` is `brilliant | great | miss | mistake | blunder`, OR `Math.abs(evalSwingWinPct) >= 12%`.

### 3.3 Accuracy & Performance Elo (`src/analysis/accuracy.ts`, `ratingEstimator.ts`)
- **Per-Move Accuracy (Lichess formula):**
  ```ts
  raw = 103.1668 * Math.exp(-0.04354 * winPercentDrop) - 3.1669
  moveAccuracy = clamp(raw, 0, 100)
  ```
- **Player Game Accuracy:**
  - Sliding-window win% volatility weights (`volatilityFloor = 0.5`, `volatilityCap = 12`).
  - Blend `0.5 * volatilityWeightedMean + 0.5 * harmonicMean` (with `epsilon = 1.0` floor) over the player's non-book moves (falling back to all moves if 100% book), clamped `[0, 100]`.
- **Performance Rating Estimate (`gameRating`):**
  - Documented, tunable piecewise-linear anchor curve in `analysisConfig.ts` mapping player accuracy / average win% loss to estimated Elo (`98% -> 2650`, `93% -> 2250`, `87% -> 1850`, `80% -> 1500`, `72% -> 1150`, `62% -> 800`, `50% -> 500`), accompanied by explicit estimate metadata (`ESTIMATE_DISCLAIMER`).

### 3.4 Tactical Detector & Coach Templates (`src/coach/`)
- **`tacticsDetector.ts`** inspects `fenBefore`, `playedMove`, `bestMove`, and refutation PV via `chess.js`:
  - `missedMate` / `mateThreatAllowed`
  - `lostMaterial` (net material / static exchange diff along refutation PV)
  - `hangingPiece` (undefended/under-defended piece attacked & captured in PV)
  - `fork` (single piece attacking >= 2 higher-value or undefended targets)
  - `pinOrSkewer` (sliding ray `B/R/Q` alignment against higher-value target/King)
  - `missedCapture` / `missedCheck`
- **`coachGenerator.ts`**:
  - Deterministic template engine generating `coachText` for `inaccuracy`, `mistake`, `miss`, `blunder` (referencing best move SAN + primary tactical motif).
  - Rule-based `coachSummary` generator producing the one-line narrative for the Summary screen's speech bubble.

---

## 4. Milestones & Swarm Work Division

Structured for `/swarm` execution with **strictly disjoint file ownership**.

### Milestone 0: Foundation & Contract Sync (Sequential Prerequisite)
- Inspect workspace for any files scaffolded by Plan 3 (`package.json`, `tsconfig.json`, `src/types.ts`).
- Ensure `chess.js`, `stockfish`, `vitest`, and `fake-indexeddb` are installed (`npm.cmd` on Windows) and `vitest.config.ts` is configured.
- Bundle Lichess `chess-openings` (`a.tsv`–`e.tsv`) into compact JSON in `src/openings/data/`.
- Create `src/config/analysisConfig.ts` and `src/types/backend.ts` (re-exporting Plan 3's `src/types.ts` types).

### Phase 1: Parallel Swarm Workers (Zero File Overlap)

| Swarm Worker | Exclusive File Ownership | Deliverables | Verification |
| :--- | :--- | :--- | :--- |
| **`worker-engine`** | `src/engine/*`, `public/stockfish/*`, `src/__tests__/uciParser.test.ts` | Stockfish WASM Web Worker, `uciParser.ts`, `stockfishClient.ts` (`MultiPV` 1–5, depth 12/16/20, queue + `AbortSignal`). | `npx.cmd vitest run src/__tests__/uciParser.test.ts` |
| **`worker-ingest`** | `src/import/*`, `src/storage/*`, `src/openings/*`, `src/__tests__/pgnParser.test.ts`, `src/__tests__/openingBook.test.ts` | `pgnParser.ts` + SHA-256 `pgnHash`, `chessComApi.ts` (archives + profile avatar), `lichessApi.ts` (NDJSON), `analysisCache.ts` (IndexedDB), `openingBook.ts` (ECO + `leftBookAtPly`). | `npx.cmd vitest run src/__tests__/pgnParser.test.ts src/__tests__/openingBook.test.ts` |
| **`worker-math-class`** | `src/analysis/winProbability.ts`, `src/analysis/accuracy.ts`, `src/analysis/ratingEstimator.ts`, `src/classification/*`, `src/__tests__/winProbability.test.ts`, `src/__tests__/accuracy.test.ts`, `src/__tests__/ratingEstimator.test.ts`, `src/__tests__/classifyMove.test.ts` | Win% & mate normalization, Lichess accuracy (volatility-weighted + harmonic), Elo estimate, `material.ts` (sacrifice/SEE), `classifyMove.ts` (all 10 classes + `isKeyMoment`). | `npx.cmd vitest run src/__tests__/winProbability.test.ts src/__tests__/accuracy.test.ts src/__tests__/ratingEstimator.test.ts src/__tests__/classifyMove.test.ts` |
| **`worker-coach`** | `src/coach/*`, `src/__tests__/tacticsDetector.test.ts`, `src/__tests__/coachGenerator.test.ts` | `tacticsDetector.ts` (hanging piece, fork, pin/skewer, missed mate, mate threat, material loss, missed capture/check), `coachGenerator.ts` (move explanations + 1-line `coachSummary`). | `npx.cmd vitest run src/__tests__/tacticsDetector.test.ts src/__tests__/coachGenerator.test.ts` |

### Phase 2: Integration & Final Verification (Sequential after Phase 1)

| Swarm Worker | Exclusive File Ownership | Deliverables | Verification |
| :--- | :--- | :--- | :--- |
| **`worker-pipeline`** | `src/analysis/analysisPipeline.ts`, `src/state/reviewService.ts`, `src/__tests__/analysisPipeline.test.ts`, `README.md` | Full-game async pipeline (cache check -> opening book -> non-blocking Stockfish eval -> UCI-to-SAN conversion -> classification -> accuracy/Elo -> coach -> cache save), `reviewService.ts` facade (`analyzeGame`, `importChessCom`, `importLichess`, `checkRetryMove`) returning Plan 3's exact `GameReview` type, end-to-end test, and `README.md` threshold docs. | `npx.cmd vitest run` (all tests pass) + `npx.cmd tsc --noEmit` |

---

**Status:** Aligned with Plan 3 (`src/types.ts` contract) and ready for your approval before starting Milestone 0.
