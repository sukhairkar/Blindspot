# Blindspot — Architecture & Developer Walkthrough

> **Purpose:** Complete technical reference for **Blindspot** (chess game review, live "What-If" top-3 analysis, and Max-Level Stockfish bot challenge) so you can rework, extend, debug, or redeploy any part of the project cleanly in the future.

---

## 1. Tech Stack & Runtime Model

Blindspot runs **100% locally** without paid APIs or external database servers:

- **Frontend Framework:** React 19, TypeScript (`strict: true`), Vite 8, Tailwind CSS v4 (OKLCH design tokens in `src/styles.css`)
- **Routing & State:** `@tanstack/react-router` (pure client-side SPA), `@tanstack/react-query`, `zustand` (`src/store/app.ts`, `src/data/useReview.ts`)
- **Motion & UI:** `framer-motion` (spring `layoutId` tabs, `CountUp`, `Burst`), `lucide-react`, `sonner` toasts, Radix Dialog & Switch (`src/components/ui/`)
- **Chess & Board:** `chess.js` v1.4.0 (rules, PGN, SAN/UCI, legality), `react-chessboard` v5.12.4
- **Engine Layer (Hybrid):**
  1. **Local Vite Middleware (`server/localEnginePlugin.mjs`):** Automatically exposes `/api/engine/health` and `/api/engine/analyze` in `vite dev` and `vite preview`, spawning a native Stockfish binary (if present) or Node Full-NNUE WASM (`node_modules/stockfish/bin/stockfish-19-single.js`).
  2. **Browser WASM Pool (`src/engine/stockfishPool.ts`):** When hosted on a static CDN without the local Vite server, `HybridEngineClient` transparently falls back to a multi-worker Web Worker pool running `public/stockfish/stockfish-19-lite-single.js` + `.wasm` (no COOP/COEP headers required).
- **Persistence & Opening Data:** IndexedDB (`src/storage/analysisCache.ts`) + bundled Lichess `chess-openings` ECO dataset (`src/openings/data/openings.json`, 3,865 positions).

---

## 2. Project Directory & File Map

```text
ChessAnalyzer/
├── index.html                           # SPA entry HTML + Google Fonts (Bricolage Grotesque, Geist, JetBrains Mono)
├── package.json                         # Dependencies & scripts (dev, build, preview, test)
├── vite.config.ts                       # Vite + React + Tailwind v4 + localEnginePlugin + manualChunks
├── vitest.config.ts                     # Vitest test runner config (@ alias)
├── tsconfig.app.json                    # Strict TypeScript config
├── server/
│   └── localEnginePlugin.mjs            # Vite dev/preview middleware for native / full-NNUE Stockfish
├── execution/
│   ├── build-openings.mjs               # Deterministic script converting Lichess ECO TSVs -> openings.json
│   └── build_walkthrough_pdf.py         # Generates BLINDSPOT_WALKTHROUGH.pdf from WALKTHROUGH.md
├── public/
│   ├── favicon.svg                      # Blindspot emblem favicon
│   ├── images/fischer.jpg               # Bobby Fischer photograph for AsciiCanvas & PhotoShowcase
│   └── stockfish/
│       ├── stockfish-19-lite-single.js  # Single-threaded browser Stockfish 19 JS wrapper
│       └── stockfish-19-lite-single.wasm# Single-threaded browser Stockfish 19 WASM binary
└── src/
    ├── main.tsx                         # Mounts RouterProvider with styles.css
    ├── router.tsx                       # TanStack Router + QueryClient factory
    ├── routeTree.gen.ts                 # Route manifest (/, /analyze, /review, /play)
    ├── styles.css                       # OKLCH tokens, glass, beam, shimmer, scanline, radar animations
    ├── types.ts                         # Canonical UI contract (Classification, EngineLine, AnalyzedMove, GameReview)
    ├── types/backend.ts                 # Extended backend types (EngineMode, PositionAnalysis, ParsedGame, etc.)
    ├── config/analysisConfig.ts         # Single source of truth for all tunable thresholds & constants
    ├── routes/
    │   ├── __root.tsx                   # Providers, global Modals, Toaster, engine teardown on unmount
    │   ├── index.tsx                    # Home screen (Hero, ImportWorkbench, OrbitShowcase, PhotoShowcase)
    │   ├── analyze.tsx                  # Animated radar progress screen during game analysis
    │   ├── review.tsx                   # Lazy-loaded ReviewWorkspace wrapper (?view=summary|moves)
    │   └── play.tsx                     # Lazy-loaded PlayArena (Max Bot Challenge) wrapper
    ├── components/
    │   ├── ClassificationBadge.tsx      # Original inline SVG badges for all 10 move classifications
    │   ├── board/
    │   │   ├── ChessBoardView.tsx       # Interactive board: drag/click, legal dots, check glow, promotion, burst
    │   │   ├── BoardCanvas.tsx          # Lazy-loaded react-chessboard wrapper
    │   │   └── parts.tsx                # EvalBar, Avatar (image/initials), PlayerBar, MoveNavBar
    │   ├── fx/
    │   │   ├── AsciiCanvas.tsx          # Offscreen-cached Matrix/ASCII + halftone canvas with pointer ripple
    │   │   └── index.tsx                # SpotlightCard, cta(), Pills, CountUp, Burst, Emblem, Wordmark
    │   ├── home/
    │   │   ├── ImportWorkbench.tsx      # 4-tab importer: Paste PGN, Chess.com API, Lichess API, .pgn upload
    │   │   └── Showcase.tsx             # OrbitShowcase & PhotoShowcase (Matrix ASCII <-> Original Photo toggle)
    │   ├── modals/Modals.tsx            # SettingsModal & ShortcutsModal
    │   ├── play/PlayArena.tsx           # Challenge Max Bot UI (White/Black/Random, tiers, Eval Peek, PGN)
    │   └── workspace/
    │       ├── Shell.tsx                # Persistent left rail / mobile drawer + recent games
    │       ├── ReviewWorkspace.tsx      # Summary/Moves tabs, keyboard shortcuts, What-If variations, Retry
    │       ├── SummaryPanel.tsx         # CoachBubble, EvalGraph, PlayerCards, 10-row table, Game Rating
    │       ├── EvalGraph.tsx            # Animated SVG area chart + clickable key-moment dots + tooltip
    │       └── ReviewPanels.tsx         # LineList, CoachPanel (What-If Top 3 + Retry + Coach), MoveList
    ├── store/app.ts                     # UI preferences store (depth, lines, arrows, coach, sound, themes)
    ├── data/
    │   └── useReview.ts                 # Primary UI-to-backend hook (analyzeSample, analyzePgn, useEngineLines)
    ├── state/reviewService.ts           # Headless backend facade (analyzePgnGame, importers, retry, playBotMove)
    ├── engine/
    │   ├── localServerClient.ts         # HybridEngineClient (/api/engine/* with StockfishPool fallback)
    │   ├── stockfishPool.ts             # Multi-worker browser WASM pool (up to 6 workers)
    │   ├── stockfishClient.ts           # Queued single-worker UCI client with AbortSignal & timeout
    │   ├── stockfish.worker.ts          # Classic Web Worker launcher for /stockfish/stockfish-19-lite-single.js
    │   └── uciParser.ts                 # Parses UCI info/bestmove, normalizes scores to White, UCI -> SAN
    ├── import/
    │   ├── pgnParser.ts                 # chess.js PGN parser + SHA-256 game hash (Web Crypto)
    │   ├── chessComApi.ts               # Chess.com public archives & player avatar fetcher
    │   └── lichessApi.ts                # Lichess NDJSON game stream parser
    ├── openings/
    │   ├── openingBook.ts               # 4-field EPD matcher (up to ply 30 with intermediate-ply carryover)
    │   └── data/openings.json           # 3,865 Lichess ECO opening positions
    ├── storage/analysisCache.ts         # IndexedDB cache keyed by <pgnHash>:d<depth>:pv<multiPv>
    ├── analysis/
    │   ├── analysisPipeline.ts          # Full game analysis orchestrator
    │   ├── winProbability.ts            # Stockfish cp/WDL -> White win% sigmoid
    │   ├── accuracy.ts                  # Lichess per-move accuracy + volatility/harmonic mean
    │   └── ratingEstimator.ts           # Piecewise-linear accuracy -> estimated Elo
    ├── classification/
    │   ├── classifyMove.ts              # 10-tier classifier (book, miss, brilliant, great, best..blunder)
    │   └── material.ts                  # Material balance & piece sacrifice detector
    ├── coach/
    │   ├── tacticsDetector.ts           # 8 tactical motif detectors (mate, material, hanging, fork, pin, etc.)
    │   └── coachGenerator.ts            # Natural-language move commentary + 1-line game summary
    ├── mock/
    │   └── samplePgn.ts                 # Featured Fischer–Spassky 1972 Game 6 PGN (1 KB)
    └── __tests__/                       # 11 Vitest unit & integration test suites (108 tests)
```

---

## 3. End-to-End Data Flows

### Flow A: Game Analysis Pipeline (`ImportWorkbench` -> `useReview` -> `analysisPipeline`)
1. **Input & Validation:**
   - User pastes PGN, uploads a `.pgn` file, or picks a match from **Chess.com** (`importChessComGames`) or **Lichess** (`importLichessGames`).
   - `useReviewStore.analyzePgn(pgn)` synchronously validates move syntax via `chess.js` (`validatePgnQuick`). On error, the Home workbench displays an inline error banner without navigating away.
   - On valid PGN, the router navigates to `/analyze` (`src/routes/analyze.tsx`), showing live move progress (`done / total`).
2. **Lazy Load & Cache Lookup (`reviewService.ts` -> `analysisPipeline.ts`):**
   - `analyzePgnGame` dynamically imports `analysisPipeline.ts` (so the `464 KB` ECO dataset is not loaded on `/`).
   - `parsePgnGame` extracts headers, move list (`fenBefore`, `fenAfter`, `san`, `uci`), and computes a deterministic SHA-256 `pgnHash`.
   - `matchOpeningBook` tags ECO code, opening name, `lastBookPly`, and `leftBookBy`.
   - `getCachedAnalysis` checks IndexedDB for `${pgnHash}:d${depth}:pv${multiPv}`. On a hit, cached evaluations load immediately with **0 engine calls**.
3. **Parallel Engine Search (`HybridEngineClient` / `StockfishPool`):**
   - Uncached unique FENs are dispatched across up to 6 concurrent workers (`ANALYSIS_CONFIG.engine.maxParallelWorkers`).
   - Strict ECO book positions use a fast book pass (`bookPassDepth: 12`, `bookPassMovetimeMs: 40`).
   - Non-book positions run at configured `depth` (`12 | 16 | 20`) and `MultiPV` (`1..5`), capped by `movetimeByDepthMs` (`140ms / 420ms / 750ms`).
   - Every UCI score is normalized to **White's perspective** (`+` = White ahead, `-` = Black ahead). Terminal checkmate/stalemate positions resolve instantaneously without invoking Stockfish.
4. **Classification, Accuracy, Rating & Coaching:**
   - Each move is scored via `winProbability.ts` (`cpCoefficient = -0.0044`, blended with Stockfish WDL at `0.35` when available) and classified by `classifyMove.ts` in deterministic precedence order (`book -> miss -> brilliant -> great -> best -> excellent -> good -> inaccuracy -> mistake -> blunder`).
   - `accuracy.ts` computes Lichess per-move accuracy and aggregates each player's score using a 50/50 blend of **volatility-weighted mean** and **harmonic mean**.
   - `ratingEstimator.ts` interpolates estimated single-game Elo across `ANALYSIS_CONFIG.ratingEstimate.anchors`.
   - `tacticsDetector.ts` simulates up to 6 plies of the engine's refutation PV to detect 8 motifs (`missed_mate`, `mate_threat_allowed`, `lost_material`, `hanging_piece`, `fork`, `pin_or_skewer`, `missed_capture`, `missed_check`), which `coachGenerator.ts` formats into human-readable move notes and the one-line `coachSummary`.
   - Results are saved to IndexedDB and delivered to `/review?view=summary`.

### Flow B: Move Review, "What-If" Top 3 Moves & Retry Mode
- **Game Navigation (`ReviewWorkspace.tsx`):** Supports `First / Prev / Next / Last / Autoplay`, keyboard shortcuts (`←/→`, `Home/End`, `Space`, `F`, `K`, `R`, `B`, `?`, `Esc`), touch swipe, and `Key Moments` filtering.
- **What-If Exploration:** Playing any legal move on the board (or clicking a move inside `LineList` / `CoachPanel`) creates a `Variation` branch.
  - `useEngineLines(liveFen, Math.max(3, settings.lines))` checks an in-memory 300-entry `liveLineCache` first (0ms cache hit), or calls `evaluatePositionLive` with `AbortController` cleanup.
  - **Top 3 Everywhere:**
    - On the board: up to 3 color-ranked arrows (`#1` Emerald `#81B64C`, `#2` Brass `#D49A45`, `#3` Cyan `#4CC3E6`).
    - Inside `CoachPanel`: `"Top 3 best moves here"` clickable list.
    - Inside `LineList`: full ranked MultiPV continuations (`Engine lines`).
    - `EvalBar` dynamically tracks the active What-If / preview evaluation.
- **Retry Mode:** Resets the board to `current.fenBefore` and validates candidate moves via `evaluateRetryMove(current, from, to, promotion)`—accepting both the exact `bestMoveUci` and strong MultiPV alternatives within `retryAcceptableMaxWinLoss` (`2.0%`), triggering a green particle `Burst` on success or shake + feedback on error.

### Flow C: Challenge Max-Level Bot (`/play` -> `PlayArena.tsx`)
- **Side & Tier Setup:** User chooses **White**, **Black**, or **Random** (50/50 draw with animated badge) and a max-skill think budget:
  - `Blitz Max`: Depth 18, `1.0s` / move
  - `Hardest` (default): Depth 22, `2.5s` / move
  - `Tournament Max`: Depth 24, `5.0s` / move
- **Engine Execution (`playBotMove`):** Forces **`MultiPV = 1`**, `Skill Level = 20`, and `UCI_LimitStrength = false` so 100% of search nodes go toward the single strongest reply.
- **Match Features:** Legal move dots/capture rings, king-in-check pulse, inline promotion chooser (`Q/R/B/N`), captured pieces & material balance, `Eval Peek` toggle, `Offer Draw` (checks live engine eval after >= 10 plies), `Resign`, `Copy PGN`, move-history inspection (`Return to live`), and **Review This Game** (pipes the match PGN straight into `/analyze`).

---

## 4. Performance Optimizations Implemented

1. **Offscreen-Cached `AsciiCanvas` (`src/components/fx/AsciiCanvas.tsx`):**
   - Previously redrew up to ~13,300 cells per frame (`26,600` canvas calls) across two active canvases on the Home page.
   - Now pre-renders the static ASCII + halftone grid onto an offscreen `baseCanvas` once per resize/image load. Each animation frame blits `baseCanvas` in 1 `drawImage` call and updates only the `170px` pointer-ripple bounding box + up to `48` sparse twinkling cells, pausing automatically when `document.hidden` or off-screen.
2. **Code Splitting & Bundle Slimming (`vite.config.ts`, `src/mock/samplePgn.ts`, `src/state/reviewService.ts`):**
   - Split `SAMPLE_PGN` out of the `76 KB` `sampleReview.ts` mock fixture.
   - Dynamically imported `analysisPipeline.ts` and separated `openings.json` (`464.22 kB` raw / `62.36 kB` gzip) into its own chunk so `/` loads without downloading the ECO database until analysis begins.
   - Lazy-loaded `ReviewWorkspace`, `PlayArena`, and `BoardCanvas`. Main `index` chunk size dropped from `903.31 kB` (`201.90 kB` gzip) to `401.96 kB` (`124.92 kB` gzip).
3. **Engine Throughput & Caching:**
   - Parallel Web Worker / native pool (`maxParallelWorkers: 6`), fast ECO book pass (`40ms`), IndexedDB game cache (`<pgnHash>:d<depth>:pv<multiPv>`), and in-memory `liveLineCache` (300 FENs) for instant What-If navigation.

---

## 5. Future Rework Playbook

### How to Enable Native Stockfish Locally (Maximum Speed & Strength)
`server/localEnginePlugin.mjs` automatically upgrades from WASM to native C++ Stockfish if you place a binary at any of:
- `bin/stockfish.exe` (Windows) or `bin/stockfish` (macOS/Linux)
- A top-level `stockfish*` folder in the repo root (e.g., extracted official Stockfish release)
- Or set environment variable `STOCKFISH_PATH=/path/to/stockfish` before running `npm run dev`.

### How to Tune Classification, Accuracy, or Elo Thresholds
Edit `src/config/analysisConfig.ts` (`ANALYSIS_CONFIG` and `PIECE_VALUES`)—no code changes needed elsewhere. Remember to bump `ANALYSIS_CONFIG.cache.dbVersion` or clear IndexedDB if you want previously cached positions re-evaluated under new engine settings.

### How to Update the ECO Opening Book
1. Download updated `a.tsv`–`e.tsv` files from `https://github.com/lichess-org/chess-openings` into `.tmp/openings/`.
2. Run `node execution/build-openings.mjs` to regenerate `src/openings/data/openings.json`.
3. Run `npm test` to verify `openingBook.test.ts`.

### How to Add a New Tactical Coach Motif
1. Add the motif ID to `TacticalMotifType` in `src/types/backend.ts`.
2. Implement detection inside `detectTacticalMotifs()` in `src/coach/tacticsDetector.ts` (assigning `severity` so motifs sort accurately).
3. Add a natural-language template in `src/coach/coachGenerator.ts` and unit tests in `src/__tests__/tacticsDetector.test.ts`.

### How to Deploy to Static Hosting (Vercel, Netlify, Cloudflare Pages, GitHub Pages)
1. Run `npm run build` (`tsc -b && vite build`).
2. Deploy the `dist/` directory. Ensure your host serves `.wasm` with `application/wasm` MIME type (standard on all modern hosts). Because `public/stockfish/stockfish-19-lite-single.*` is single-threaded, **no COOP/COEP headers are required**, and `HybridEngineClient` will automatically fall back to `StockfishPool` in the browser when `/api/engine/health` returns 404.

---

## 6. Verification & Measured Benchmarks

- **Test Suite (`npx.cmd vitest run`):** `11/11` test files passed (`108/108` tests).
- **Typecheck & Production Build (`npx.cmd tsc --noEmit && npm.cmd run build`):** Exited `0` in `1.50s`.
- **Live `vite preview` + Native Engine Latency Benchmark (`127.0.0.1:4179`):**
  - `GET /`: `200` (`1488` bytes) in `10 ms`
  - `GET /api/engine/health`: `{ ok: true, mode: "native", concurrency: 6 }` in `5 ms`
  - `POST /api/engine/analyze` (What-If `MultiPV=3`, `depth=16`, cold start): `1101 ms`
  - `POST /api/engine/analyze` (Max Bot `MultiPV=1`, `movetimeMs=1000`, `depth=21`): `1015 ms`
