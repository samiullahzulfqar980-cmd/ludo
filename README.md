# Lichess-style Chess — web, Android & iOS

A clean, mobile-first chess app that recreates the Lichess experience:
quick pairing, a game lobby, tournaments, puzzles, lessons, broadcasts and a
full analysis board — playable in the browser and installable as a native
Android/iOS app through Capacitor. The Stockfish engine runs **locally**
(WebAssembly in a Web Worker, works offline inside the app).

> Unofficial educational clone inspired by lichess.org. Not affiliated with
> Lichess. Stockfish is GPLv3 software (licence in `public/engine/Copying.txt`).

## Features

- **Play** (home): quick-pairing tiles (1+0 … ∞), "Create a game" with variant,
  time control, colour, opponent (computer / friend on this device) and bot
  difficulty, plus a browsable lobby of open challenges.
- **Game screen**: clocks with increment, captured pieces + material diff,
  tap-to-move **and drag**, promotion picker, move list with position review,
  resign, draw offers, takeback, board flip, shareable PGN, rematch, and an
  optional live engine line with best-move arrow.
- **Variants**: Standard, Chess960 (random legal back rank, full castling),
  King of the Hill, Three-check, Atomic, Racing Kings, Horde and Crazyhouse
  (pockets + drops) — see `src/lib/variantGame.ts` for the exact rulesets.
- **Puzzles**: hand-built puzzles (mates, forks, discovered attacks, en
  passant, promotion, skewer) with scripted replies, hints, a moving puzzle
  rating, and progress saved on-device.
- **Analysis board**: free play for both colours, variants, FEN/PGN import,
  Stockfish evaluation bar, principal line in SAN, best-move arrow, engine
  depth setting.
- **Learn & Watch**: step-by-step lessons with boards, and a replayable
  broadcast of Morphy's Opera Game (1858).
- **Local everything**: no account, no server. Settings, ratings and progress
  persist on-device (Capacitor Preferences on native, localStorage on web).
- **Native bridge** (Capacitor): status bar colour, splash screen, haptics on
  moves, OS share sheet for PGN/results, Android hardware back button,
  persistent storage. On web every native call safely no-ops/falls back.

## Quick start (web)

Requirements: **Node.js 22+** (Capacitor 8 needs it).

```bash
npm install
npm run dev        # dev server on http://localhost:5173 (0.0.0.0, phone-testable on your LAN)
npm run build      # production build -> dist/
npm run preview    # serve the production build locally
```

## Stockfish setup

The engine is the **lite single-threaded** build of Stockfish 19
(`stockfish-19-lite-single.js` + `.wasm`, ~1.8 MB) in `public/engine/`,
loaded as a Web Worker by `src/lib/engine.ts`. Vite copies `public/` into
`dist/` verbatim, so the engine ships inside the web build *and* inside the
Android/iOS apps after `cap sync` — fully offline, no CDN.

Why lite-single: it needs no `SharedArrayBuffer` / cross-origin isolation
headers, so it works in Safari, old Android WebViews and plain previews.
`vite.config.ts` still sends COOP/COEP headers in dev/preview so a future
multi-threaded build can be dropped in.

Behaviour, end to end:

1. `stockfish.ensure()` creates the worker, sends `uci`, waits for `uciok`,
   sets `Hash 64` / `Threads 1`, then `isready`.
2. Play: `position fen …` + `go movetime …` (by difficulty), parsed `bestmove`.
3. Analysis: `go depth <setting>` with streamed `info … pv …` lines converted
   to SAN for display.
4. If the worker cannot start (ancient browser, blocked workers), the app
   transparently falls back to the built-in alpha-beta engine in
   `src/lib/fallbackEngine.ts` — games and analysis keep working. The Settings
   screen has a **Test engine** button that reports which engine answered.
5. Variants that standard UCI Stockfish doesn't speak (Crazyhouse, Horde,
   Racing Kings, Atomic, 960, …) use the local bot/evaluator instead.

To refresh the vendored engine files: `npm run engine:fetch`
(downloads the npm `stockfish` tarball and extracts the lite-single pair).

## Android & iOS (Capacitor 8)

The `android/` and `ios/` projects are generated and committed in this repo
(Capacitor treats them as source assets — edit them like any native project).
App id: `com.ludo.chess` (change it in `capacitor.config.ts` **and** regenerate
the platforms if you publish under your own id).

Platform requirements (Capacitor 8): Node 22+, **Android Studio 2025.2.1+**
(bundled JDK 21, Android SDK API 24+), and for iOS a **Mac with Xcode 26+**
(iOS projects now use Swift Package Manager by default).

Everyday workflow:

```bash
npm install
npm run build          # build the web app into dist/
npx cap sync           # copy dist/ + plugin config into android/ and ios/
```

Run on a device/emulator:

```bash
# Android (USB device or emulator running, Android Studio installed)
npm run cap:run:android        # build + sync + run on connected device/emulator
# …or open the project:
npm run cap:open:android       # Android Studio → Run ▶

# iOS (macOS + Xcode only)
npm run cap:run:ios            # build + sync + run on simulator/device
npm run cap:open:ios           # opens Xcode
```

First-time setup only (already done in this repo; re-run if you delete the folders):

```bash
npm run cap:add:android
npm run cap:add:ios
```

Handy scripts: `cap:sync` (build+sync all), `cap:android`, `cap:ios`,
`cap:run:android`, `cap:run:ios`. **After every web change: rebuild + sync**
(`npm run cap:sync`) or the native apps keep shipping the old bundle.
Live-reload debugging: uncomment `server.url`/`cleartext` in
`capacitor.config.ts`, point it at your machine's LAN IP, run `npm run dev`,
then `npx cap sync`.

> Notes: this sandbox (Linux, no JDK/Xcode) generated and synced both native
> projects and verified `cap sync` + `cap doctor` (Android OK), but cannot
> compile an APK or Xcode project — do that final step on your machine with
> Android Studio / Xcode as above.
> Intentionally **no service worker**: service workers can block Capacitor's
> bridge injection inside the native WebView.

## Project structure

```
src/
  App.tsx                 hash router, header, mobile bottom-nav
  screens/                Home (play/lobby), Game, Puzzles, Analysis,
                          Learn (+Watch), More, Settings
  components/Board.tsx    board renderer: tap + drag, coordinates, themes,
                          best-move arrow, promotion-friendly targets
  lib/
    variantGame.ts        rules for all 8 variants on top of chess.js
    engine.ts             Stockfish worker manager (UCI, queueing, fallback)
    fallbackEngine.ts     built-in alpha-beta engine
    controller.ts         shared tap/drag/promotion move controller
    native.ts             Capacitor bridge (haptics/share/statusbar/…)
    store.ts, sound.ts, data.ts
public/engine/            Stockfish 19 lite-single (.js/.wasm) + GPL licence
android/, ios/            generated Capacitor native projects (committed)
capacitor.config.ts       appId, webDir=dist, splash/status-bar config
vite.config.ts            base './' (required for Capacitor), host/headers
```

## Troubleshooting

- **Native app shows old UI** → `npm run build && npx cap sync`, reinstall the app.
- **Engine shows "unavailable" in Settings** → the built-in JS engine is in use;
  check on a modern browser/WebView. Stockfish files must exist at
  `dist/engine/stockfish-19-lite-single.*` after build.
- **Preview host blocked (dev)** → `vite.config.ts` already sets
  `server.allowedHosts: true` for proxied previews.
- **`cap run android` says no Java / JDK** → open the project in Android Studio
  (it bundles JDK 21) or set `JAVA_HOME` to its `jbr` folder.
- **iOS build errors about Xcode version** → Capacitor 8 requires Xcode 26+ on macOS.

## Verification performed

- `npm run build` (TypeScript strict + Vite) — clean.
- Variant unit checks (all 8 variants: castling, drops, explosions, Horde,
  Racing-Kings no-check rule, win conditions) — pass.
- Every puzzle solution replayed move-by-move in chess.js — all legal, mates are mate.
- Stockfish lite-single WASM exercised over UCI (`uci` → `uciok` → `go depth 10`
  → `bestmove b8c6`) — works.
- Headless UI smoke test of every screen + a played move — no console errors.
- `npx cap sync` for both platforms; engine assets present in both native projects.
