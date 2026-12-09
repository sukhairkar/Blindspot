# Blindspot — Chess Game Review

Client-side chess game review application built with Vite, React, TypeScript, Tailwind CSS, `chess.js`, `react-chessboard`, Zustand, and Stockfish 19 WASM. All engine analysis, opening book matching, move classification, tactical coaching, and IndexedDB caching run locally in the browser with zero backend server required.

## Architecture

Blindspot separates the frontend review UI (Plan 3) from the headless analysis engine and coaching pipeline (Plan 1 & 2) via a shared TypeScript contract (`src/types.ts`) and a single service facade (`src/state/reviewService.ts`).

```text
public/
  stockfish/
    stockfish-19-lite-single.js   # Classic Web Worker entry point for Stockfish 19 WASM
    stockfish-19-lite-single.wasm # Single-threaded Stockfish 19 WebAssembly binary

src/
  analysis/
    analysisPipeline.ts   # End-to-end analyzeGame() orchestrator (PGN -> Book -> Cache -> Engine -> Classify -> Coach)
    winProbability.ts     # Lichess centipawn-to-win% sigmoid and sortable mate scaling
    accuracy.ts           # Per-move exponential accuracy & volatility-weighted + harmonic player accuracy
    ratingEstimator.ts    # Piecewise-linear single-game performance Elo estimator
  classification/
    classifyMove.ts       # 10-tier move classifier (brilliant, great, best, excellent, good, book, inaccuracy, mistake, miss, blunder)
    material.ts           # Board material balance & piece sacrifice detection
  coach/
    tacticsDetector.ts    # 8 tactical motif detectors (missed mate, mate threat, lost material, hanging piece, fork, pin/skewer, missed capture, missed check)
    coachGenerator.ts     # Natural-language move commentary & one-line game summary generator
  config/
    analysisConfig.ts     # Single source of truth for all tunable thresholds, formulas, and cache constants
  engine/
    stockfish.worker.ts   # Classic Web Worker helper loading /stockfish/stockfish-19-lite-single.js
    stockfishClient.ts    # Queued UCI client (IEngineClient / StockfishClient) with MultiPV, timeout, and AbortSignal support
    uciParser.ts          # UCI info/bestmove parsing, White-perspective score normalization, and UCI-to-SAN PV conversion
  import/
    pgnParser.ts          # chess.js PGN parser, custom FEN support, and Web Crypto SHA-256 game hashing
    chessComApi.ts        # Chess.com public archives & avatar importer
    lichessApi.ts         # Lichess NDJSON user games importer
  openings/
    openingBook.ts        # Local ECO book matcher with intermediate-ply gap carryover (up to ply 30)
    data/openings.json    # 3,865 Lichess ECO opening positions keyed by 4-field EPD
  storage/
    analysisCache.ts      # IndexedDB persistence keyed by <pgnHash>:d<depth>:pv<multiPv>
  state/
    reviewService.ts      # Headless facade for Plan 3 UI (analyzePgnGame, remote importers, evaluateRetryMove, getKeyMomentPlies, disposeReviewEngine)
  types.ts                # Core frontend GameReview / AnalyzedMove / EngineLine contract
  types/backend.ts        # Extended backend types (ExtendedGameReview, AnalysisProgress, RetryMoveResult, etc.)
  data/useReview.ts       # Plan 3 React data hook (mock swap point connecting UI to reviewService.ts)
  store/useReviewStore.ts # Zustand UI, board navigation, preview, retry, and settings store
  components/ & screens/  # Plan 3 React UI components and screens
```

## Setup & Commands

```bash
npm install        # Install dependencies
npm run dev        # Start Vite dev server
npm test           # Run Vitest unit & integration test suite
npm run build      # Type-check and build production bundle
npx tsc --noEmit   # Run strict TypeScript type-check
```

## How Stockfish WASM Runs in the Browser

1. **Static WASM assets (`public/stockfish/`)**: `public/stockfish/stockfish-19-lite-single.js` and `public/stockfish/stockfish-19-lite-single.wasm` are served directly from `/stockfish/*` so Vite does not bundle or rewrite internal WASM asset URLs.
2. **Worker instantiation (`src/engine/stockfish.worker.ts`)**: `createStockfishWorker()` creates a classic Web Worker pointing at `/stockfish/stockfish-19-lite-single.js` (and guards any `importScripts` bridge when loaded directly as a worker module).
3. **Sequential UCI lifecycle (`src/engine/stockfishClient.ts`)**: `StockfishClient` lazily spawns the worker on the first `analyzePosition` call, performs the `uci` -> `uciok` handshake, sets `MultiPV` (`1..5`), synchronizes with `isready` -> `readyok`, and serializes searches via an internal promise queue.
4. **Cancellation & timeouts**: Each position search enforces `ANALYSIS_CONFIG.engine.positionTimeoutMs` (30s) and listens to `AbortSignal`. When aborted, `StockfishClient` sends `stop` and drains `readyok` before accepting the next position.
5. **Normalization**: Raw Stockfish `cp` and `mate` scores (which UCI emits from the side-to-move's perspective) are normalized to White's perspective (`+` favors White, `-` favors Black), and terminal checkmate/stalemate positions (`0` legal moves / `mate 0`) are resolved cleanly in `analysisPipeline.ts`.

## Connecting Plan 3 UI (`src/data/useReview.ts`) to `src/state/reviewService.ts`

`src/state/reviewService.ts` provides the complete headless facade designed to replace the mock data in Plan 3 without modifying any UI components:

1. **Game Analysis (`src/data/useReview.ts` & `src/App.tsx`)**:
   - Call `analyzePgnGame(pgnText, { depth, multiPv, signal, onProgress })` from `src/state/reviewService.ts`, passing `settings.depth` and `settings.multiPv` from `useReviewStore`.
   - Forward `onProgress` (`phase`, `currentMove`, `totalMoves`, `percent`, `message`) into `useReviewStore.getState().setAnalysisProgress(...)`.
   - Pass an `AbortController.signal` so the Analyzing screen's Cancel button cleanly aborts mid-analysis.
   - `ExtendedGameReview` returned by `analyzePgnGame` is structurally assignable to `GameReview` (`src/types.ts`), so it drops straight into `useReview()`.
   - Call `disposeReviewEngine()` on app teardown if you want to terminate the shared browser `StockfishClient` worker.
2. **Remote Game Importers (`src/screens/HomeScreen.tsx`)**:
   - Replace `findMockGamesByUsername(...)` with `importChessComGames(username, limit)` and `importLichessGames(username, limit)` from `src/state/reviewService.ts`.
3. **Interactive Retry Mode (`src/components/BoardView.tsx`)**:
   - Use `evaluateRetryMove(currentMove, sourceSquare, targetSquare, promotion)` to validate legality, detect exact best moves (`isBest`), recognize strong MultiPV alternatives within `retryAcceptableMaxWinLoss` (`isAcceptable`), and surface `feedback`.
4. **Key Moments (`src/store/useReviewStore.ts`)**:
   - Use `getKeyMomentPlies(review.moves)` to retrieve all 1-indexed plies marked `isKeyMoment`.

## Tunable Thresholds (`src/config/analysisConfig.ts`)

Every threshold and constant used by the engine client, win-probability curve, accuracy model, move classifier, performance rating curve, tactical coach, and cache is centralized in `ANALYSIS_CONFIG` and `PIECE_VALUES` inside `src/config/analysisConfig.ts`:

### Engine (`ANALYSIS_CONFIG.engine`)

| Key | Value | Description |
| --- | --- | --- |
| `defaultDepth` | `16` | Default Stockfish search depth (`12 \| 16 \| 20`) |
| `supportedDepths` | `[12, 16, 20]` | Allowed search depths exposed in UI settings |
| `defaultMultiPv` | `3` | Default number of MultiPV principal variations (`1..5`) |
| `minMultiPv` | `1` | Minimum allowed MultiPV count |
| `maxMultiPv` | `5` | Maximum allowed MultiPV count |
| `maxParallelWorkers` | `6` | Max parallel Stockfish Web Workers in `StockfishPool` |
| `movetimeByDepthMs` | `{ 12: 140, 16: 420, 20: 750 }` | Per-position time caps (ms) by depth |
| `bookPassDepth` | `12` | Depth used for strictly-internal ECO opening book positions |
| `bookPassMovetimeMs` | `40` | Per-position time cap (ms) for internal opening book pass |
| `positionTimeoutMs` | `30000` | Per-position UCI search timeout in milliseconds |

### Win Probability (`ANALYSIS_CONFIG.winProbability`)

| Key | Value | Description |
| --- | --- | --- |
| `cpCoefficient` | `-0.0044` | Centipawn-to-win% logistic sigmoid coefficient calibrated for Stockfish 19 |
| `wdlBlendWeight` | `0.35` | Blend weight for Stockfish WDL vs human-calibrated cp sigmoid |
| `mateBaseCp` | `10000` | Synthetic centipawn base for sorting mate scores |
| `mateStepCp` | `10` | Per-ply mate distance penalty (`mateBaseCp - \|mate\| * mateStepCp`) |

### Accuracy (`ANALYSIS_CONFIG.accuracy`)

| Key | Value | Description |
| --- | --- | --- |
| `multiplier` | `103.1668` | Exponential per-move accuracy scale factor `A` |
| `decayRate` | `-0.04354` | Exponential decay rate `B` applied to `winPercentDrop` |
| `offset` | `-3.1669` | Exponential formula offset `C` (`A * exp(B * drop) + C`) |
| `volatilityWindowSize` | `4` | Sliding window size (player moves) for volatility weighting |
| `volatilityFloor` | `0.5` | Minimum window standard-deviation weight |
| `volatilityCap` | `12.0` | Maximum window standard-deviation weight |
| `harmonicFloor` | `1.0` | Minimum per-move accuracy inside harmonic mean to prevent zero division |
| `volatilityWeight` | `0.5` | Blend weight for the volatility-weighted mean |
| `harmonicWeight` | `0.5` | Blend weight for the harmonic mean |

### Move Classification (`ANALYSIS_CONFIG.classification`)

| Key | Value | Description |
| --- | --- | --- |
| `bestMaxWinLoss` | `0.5` | Max win% drop to classify a non-PV1 move as `best` |
| `excellentMaxWinLoss` | `2.0` | Max win% drop for `excellent` (Chess.com V2: `<= 2%`) |
| `goodMaxWinLoss` | `5.0` | Max win% drop for `good` (Chess.com V2: `<= 5%`) |
| `inaccuracyMaxWinLoss` | `10.0` | Max win% drop for `inaccuracy` (Chess.com V2: `<= 10%`) |
| `mistakeMaxWinLoss` | `20.0` | Max win% drop for `mistake` (Chess.com V2: `<= 20%`; above is `blunder`) |
| `miss.minOpponentWinLoss` | `10.0` | Preceding opponent move win% drop required to trigger `miss` |
| `miss.minMissedGain` | `12.0` | Minimum missed win% gain relative to best play for `miss` |
| `miss.minMoverWinLoss` | `10.0` | Minimum mover win% drop on the played move for `miss` |
| `great.maxWinLoss` | `1.5` | Max win% drop from best move allowed for `great` |
| `great.minSecondBestGap` | `15.0` | Min win% gap between PV1 and PV2 ("only move") for `great` |
| `great.turnaroundBeforeMax` | `45.0` | Max pre-move win% for `great` turnaround rule |
| `great.turnaroundAfterMin` | `52.0` | Min post-move win% for `great` turnaround rule |
| `brilliant.minSacrificePawns` | `3` | Minimum material sacrificed in pawn units (`3` = minor piece) |
| `brilliant.maxWinLoss` | `2.5` | Max win% drop from best move allowed for `brilliant` |
| `brilliant.minWinPctAfter` | `45.0` | Minimum post-move win% required for `brilliant` |
| `brilliant.maxAlreadyWinningCp` | `800` | Skip `brilliant` if mover already leads by more than this many cp |
| `keyMomentMinSwingWinPct` | `12.0` | Win% swing threshold marking `isKeyMoment: true` |
| `keyMomentClasses` | `["brilliant", "great", "miss", "mistake", "blunder"]` | Classifications automatically marked as key moments |

### Game Rating Estimate (`ANALYSIS_CONFIG.ratingEstimate`)

| Key | Value | Description |
| --- | --- | --- |
| `anchors` | `0→200, 50→500, 62→800, 72→1150, 80→1500, 87→1850, 93→2250, 98→2650, 100→2900` | Piecewise-linear accuracy-to-Elo anchor curve |
| `minElo` | `200` | Lower Elo clamp |
| `maxElo` | `3000` | Upper Elo clamp |
| `disclaimer` | `"Estimated single-game performance rating derived from accuracy; statistical approximation only."` | Statistical estimate disclaimer attached to `ExtendedGameReview` |

### Coaching & Retry (`ANALYSIS_CONFIG.coach`) & Material (`PIECE_VALUES`)

| Key | Value | Description |
| --- | --- | --- |
| `coach.refutationLookaheadPlies` | `6` | Max refutation PV plies simulated for tactical motif detection |
| `coach.minMaterialLossPawns` | `1` | Minimum material loss (pawn units) to trigger `lost_material` |
| `coach.retryAcceptableMaxWinLoss` | `2.0` | Max win% drop vs PV1 for an alternative move in Retry Mode to count as acceptable |
| `PIECE_VALUES` | `{ p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }` | Standard piece values (in pawns) used across tactics & sacrifice checks |

### Cache (`ANALYSIS_CONFIG.cache`)

| Key | Value | Description |
| --- | --- | --- |
| `dbName` | `"blindspot-analysis-db"` | IndexedDB database name |
| `dbVersion` | `4` | IndexedDB schema version |
| `storeName` | `"game-analyses"` | IndexedDB object store name (`keyPath: "cacheKey"`) |
