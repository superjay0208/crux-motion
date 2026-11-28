# Crux Motion candidate validation

## Switchback and Granite Lip

This update adds catch cues, a hand swap and optional supported deadpoint on Switchback, and a Sloper with a visible balance warning on Granite Lip. Standard Sloper play uses a Jug fist. The curved hand is available as a camera trial from Grip Lab. The recorded Warmup comparison can toggle catch cues through Settings.

| Check | Result |
| --- | --- |
| Unit and physics | 151 passed. Coverage includes a mirrored hand swap, deliberate two-hand release during a match, occlusion of the receiving hand, recentering during a deadpoint, and a Sloper recovery followed by a sustained sideways slip. [Unit results](unit-results.json) |
| Campaign | Both controllers cleared all 20 boulders and reproduced their results in fresh simulations. Both cleared Switchback by the swap, the crossover and the low recovery line. The reference Switchback replay lands the supported deadpoint. [Hand anchors](campaign-results.json) · [Joint motors](motor-campaign-results.json) |
| Camera controls | At 10 and 15 generated observations per second, Switchback cleared via both the swap and the crossover with all generated hand landmarks inside the frame. Edge ran the Granite Lip camera entry, caught the Sloper with the curved grip, and released by straightening and spreading the fingers. [Camera and physics fixtures](../game/tests/next-moves.test.ts) · [Browser results](web-results.json) |
| Browser | 24 Edge checks passed. The result print shows the ordered hand contacts and supported catch. The catch cue setting survives reload. The production subpath check resolved all assets, fit the responsive wall and verified both inference workers. [Switchback result](screenshots/switchback-attempt.jpg) · [Granite Lip catch](screenshots/granite-lip.jpg) · [Browser performance](web-subpath-perf.json) |

A live player trial is pending. The suggested first session uses Warmup with catch cues on and off, followed by Switchback and the Granite Lip fist. [Design and playtest plan](../research/CORE_GAMEPLAY_NEXT.md) · [Local recording presets](RECORDED_TESTS.md)

## Featured climbs release

The local release was packaged at `2026-11-28T09:57:08.380Z` with source hash `82374f88d33da951ab0130fd85f21b313f6cc473fa8cd85a2cae0c5cf4361aac`. The Pages workflow rebuilds from the pushed commit on Linux.

| Check | Result |
| --- | --- |
| Unit and physics | All 137 passed, including three attempts that matched TOP after skipping the required dyno and a Ricochet launch from the wrong hold pair. [Unit results](unit-results.json) |
| Campaign | Both controllers cleared all 18 boulders and reproduced every run in a fresh simulation. The four dyno routes earned their marked transfer in each controller. [Hand anchors](campaign-results.json) · [Joint motors](motor-campaign-results.json) |
| Browser | All 22 Edge checks passed. A synthetic detector stream drives a start, fall, two-fist retry and second start on Freeblast Slab through the camera entry point. The Freerider map advances during the recorded climb and resets on retry. The mobile atlas opens the three original sectors with reduced motion and the route selected in the atlas opens in Practice. On a 1280 × 720 viewport the camera panel measured 432 × 274 pixels by default and 573 × 389 when enlarged. Both the video and the tracking overlay retained the full image. On a 390 × 844 viewport a generated 4:3 feed fit below the wall. [Browser results](web-results.json) |
| Framing on previous recordings | Across six recordings, 1,829 distinct active-play frames contained two detected hands. Both hands passed the previous geometric return check in 1,571 frames (85.9%). The new wrist guide accepted 1,740 (95.1%). This count excludes frames with missing hands and measures geometry only. Grip recognition, tracking quality, and a steady return are separate checks. |

| Featured climb | Test result |
| --- | --- |
| Ricochet rehearsal | The hand-anchor pilot landed the marked rightward dyno from the rehearsal spawn. Edge printed the actual flight after a miss, and retry restored both contacts at LAUNCH. A scripted input playthrough of the live result confirmed a successful catch updates the rehearsal tally. |
| The Undertow | Both controllers cleared both lines. A hand-anchor input playthrough printed six jug-line moves and three dyno-line moves. [Two printed lines](screenshots/undertow-lines.jpg) |
| Freerider outing | Scripted controls cleared Hollow Flake, reached the ledge, bookmarked, reloaded and cleared Monster Offwidth. A simulated hand stream verified that the ledge waits for open or lowered hands, then a fresh pair of Jug fists before the countdown. [Ledge view](screenshots/freerider-ledge.jpg) |

The five Freerider problems require all marked catches. The new regression covers touching TOP before completing the circuit. [Monster Offwidth gameplay](screenshots/freerider-monster.jpg)

Launchpad teaches the vertical dyno. Ricochet requires rightward release momentum across 0.91 metres. Vice Grip reverses the launch direction across 0.78 metres and adds a sidepull finish. Reversing the required direction on each recorded solve denied the clear. The King Line asks for a dyno from REST before its upper crimps. A valid transfer starts with both hands on the marked launch holds and lands the first airborne catch on the marked target. Cross-Body requires crossing your arms while hanging and Under the Roof requires the palm-up SCOOP. The first four routes still introduce the basic grips and reaches. A fresh human webcam climb on this build is pending.

## November 17 published build and historical measurements

Updated November 17, 2026, Pacific time. Version **0.1.0**, local Windows & GitHub Pages build. Milestones 1–9 combined forensic analysis across six local play recordings, production web-performance profiling, a full art/UX/mechanics overhaul, and webcam dyno responsiveness hardening: low-latency `640×360` camera worker capture, `HolisticLandmarker` 2D unwrapping, `260 ms` closed-fist continuity, `650 ms` stationary `frameEdge` & `750 ms` `InputProtection` false-pause elimination, free-hand neutral recentering, `camera.assistDynoFlight` overhead reach re-indexing, a high-margin **3-grip + Release** gesture engine (`Jug`, `Crimp`, `Pinch`, `Open` with 1-frame velocity-assisted release/catch latching, live 4-class confidence meters, and zero `sloper` ambiguity), warm limestone/terracotta bouldering topo UI (`Fredoka` + `Bebas Neue` + `BarlowCondensed`), polygon-sculpted 2D climber & 3D holds, dual **Stamina & Forearm Pump** (diegetic *Jusant*-style climber rig + HUD `#stamina-panel`), **12 open-selection boulders (`B1`–`B6`)** under a pure **Match Top to Win** rule, responsive two-hand dynos (`60`-tick capture window, compact momentum drive, `34`-tick stagger-safe dual release, `12`-tick airborne coyote catch, and **Dyno Focus `0.38×`/`0.54×` bullet-time**), apex deadpoints, impact frames & micro hit-stop, batched 2D Canvas rendering, zero-JSON 120 Hz simulation hot paths, **Assisted climb mode**, **Personal Best Ghosts**, and `launch.mjs` (`run.bat`) hardening. See [UI & art direction research](../research/UI_AND_ART_DIRECTION.md), [forensic telemetry & game-feel research](../research/GAME_FEEL_AND_WEBCAM_RESEARCH.md), [centering acceptance](CENTERING.md), and [control foundations & ports](../research/CONTROL_FOUNDATIONS.md).

## Build & Live Deployment

- **Live GitHub Pages URL:** [https://superjay0208.github.io/crux-motion/](https://superjay0208.github.io/crux-motion/)
- **Personal Website Portfolio:** [https://superjay0208.github.io/](https://superjay0208.github.io/) (`superjay0208/superjay0208.github.io` commit `70c9bef6c3855aab7aded2c0694e21ec9c570a1d`)
- Source hash: `f6707917c091e4ff4909fa7e4306c52c6baf9e01c9a0e48bc6b500f047e256b3`.
- Built at `2026-11-18T07:00:44.512Z` locally (November 17, 2026 in Pacific time).
- Node 24.19.0 / npm 11.17.0; TypeScript 5.7.2, Vite 6.0.3, Planck 1.5.0, MediaPipe Tasks Vision 0.10.32, Playwright 1.56.1 (Microsoft Edge `157.0.0.0`).
- Standalone local server serves `game/dist/` at `http://127.0.0.1:4318/`. Double-click `run.bat` to launch locally (gracefully reuses an already-running instance on port `4318`).

### November 17 checks

| Check | Result | Scope |
|---|---|---|
| TypeScript & Vitest | **125/125 pass** (`10` files) | [Unit results](unit-results.json); 4-class gesture margin (`>= 0.25`) + rolled-fist guard, 1-frame release/catch latch, `60`-tick dyno window, `34`-tick staggered release, `12`-tick coyote catch, `0.38×` Dyno Focus + `assistDynoFlight` + `wrist.y = 0.985` / `0.42` visibility stress test (`Launchpad` & `Ricochet`), `650 ms` `frameEdge` / `750 ms` `InputProtection`, stamina/pump, pure Match-Top, physics, mirror, hands-free, replay, recording isolation |
| 120 Hz simulation benchmark | **Pass (`p95 = 0.0366 ms` < `1.0 ms`)** | [Perf benchmark](perf-benchmark.json); `72,000` steps (`600 s` simulated in `1.84 s`, **`326.7×` realtime**) |
| Production build | **Pass** | Classic bundled worker (`tracking.worker.js`), 4 self-hosted OFL `.ttf` fonts, pinned local models/WASM, warm stone-ochre-emerald SVG favicons, build provenance |
| Hand-anchor campaign | **12/12 solve; 12/12 identical fresh replays** | [Anchor results](campaign-results.json); all 12 sloper-free `B1`–`B6` boulders (`268–562` ticks) |
| Legacy motor campaign | **12/12 solve; 12/12 identical fresh replays** | [Motor results](motor-campaign-results.json); comparison regression suite (`316–1226` ticks, `24/24` total climbs) |
| Live MS Edge E2E & HTTP suite | **15/15 pass** (`24.9s`) | [Web results](web-results.json); `assets.spec.ts` (`7/7`) + `gameplay.spec.ts` (`8/8` incl. 12-boulder landing grid, stamina HUD, `#dyno-slowmo-toggle`, Grip Lab 4-class bars, `Cross-Body` beta, `Launchpad` `0.38×` Dyno Focus + `KeyV`/`#release-both` + impact frame), zero 4xx/5xx, zero external requests |
| Local `/crux-motion/` subpath gate | **Pass (`59.15–59.73 FPS` vsync, `1.16–1.46 ms` work)** | [Subpath perf](web-subpath-perf.json); `Fredoka`/`Bebas Neue`/`Display` verified, `12` open boulders, `0` landing `.task`/`.wasm` fetches, `?route=motion-09` (`Split Decision`) deep-link, reload persistence |
| Live GitHub Pages HTTPS gate | **Pass (`59–60 FPS` vsync, `0` landing `.task`/`.wasm`)** | [Live perf](web-live-perf.json), [Live screenshot](screenshots/live-crux-motion.jpg); `paired` & `holistic` GPU workers verified over HTTPS |
| Live personal website portfolio | **Pass (`0` errors, live click-through)** | [Portfolio screenshot](screenshots/portfolio-live.jpg); 3-card row aligned with Milestone 8 warm limestone/terracotta card SVG, `Crux` SVG, `CS 184`, and `6` `CS 180` links verified |
| Live MS Edge GPU worker smoke | **Pass (`GPU` delegate on both)** | [Model smoke](model-smoke.json); `paired` steady-state `~16.15 ms`, `holistic` steady-state `~9.23 ms` on 5 blank frames |
| Rendered desktop screenshots | **Captured & visually inspected** | [Landing](screenshots/landing-desktop.jpg), [Practice](screenshots/game-desktop.jpg), [Grip Lab](screenshots/grip-lab-desktop.jpg), [Cross-Body Beta](screenshots/cross-current-beta.jpg), [Dyno Impact](screenshots/dyno-impact.jpg) |
| Counterfactual 6-clip replay | **Evaluated locally** | `scripts/review-recorded-anchors.ts`; raw private media/landmarks remain inside Git-ignored `personal-recordings/` |
| Live human webcam playthrough | **Pending player session** | Automated suites and counterfactual replays do not substitute for fresh human comfort/completion testing |

### November 17 campaign results

All twelve open-selection boulders (`B1`–`B6`) use only high-margin `jug`, `crimp`, and `pinch` holds (`0` slopers), `controller: "anchors"`, normal semantic inputs, strategic forearm/core stamina rules, simultaneous two-hand dyno launches on dyno boulders (`Launchpad`, `Ricochet`, `The King Line`), and pure dual-hand `TOP` matching (`0.35 s`):

| Boulder | Grade & Style | Hand-anchor ticks at 120 Hz | Seconds | Style telemetry | Fresh replay |
|---|---|---:|---:|---|---|
| Warmup Buckets (`motion-01`) | `B1 · Jugs` | 268 | 2.23s | — | Pass |
| Campus Rungs (`motion-02`) | `B1 · Jug Ladder` | 302 | 2.52s | — | Pass |
| Razor Edges (`motion-03`) | `B2 · Crimps & Rest` | 268 | 2.23s | — | Pass |
| Twin Fins (`motion-04`) | `B2 · Pinch Pillar` | 302 | 2.52s | — | Pass |
| Pendulum Traverse (`motion-05`) | `B3 · Swing Line` | 302 | 2.52s | `crossed` | Pass |
| Cross-Body (`motion-06`) | `B3 · Twist & Reach` | 268 | 2.23s | `crossed` | Pass |
| Launchpad (`motion-07`) | `B3 · Double Dyno` | 322 | 2.68s | `flew` | Pass |
| Under the Roof (`motion-08`) | `B4 · Undercling Lip` | 302 | 2.52s | `undercling` | Pass |
| Split Decision (`motion-09`) | `B4 · Dual Beta` | 302 | 2.52s | — | Pass |
| Ricochet (`motion-10`) | `B5 · Swing Dyno` | 437 | 3.64s | `flew` | Pass |
| Vice Grip (`motion-11`) | `B5 · Crimp + Sidepull Pinch` | 302 | 2.52s | — | Pass |
| The King Line (`motion-12`) | `B6 · Full Boulder` | 562 | 4.68s | `flew` | Pass |

Pilot solutions run faster than human tempo and establish mechanical feasibility and replay determinism rather than human webcam difficulty. Watching demonstrations never awards route progress.

## Counterfactual evaluation across 6 personal recordings

Replaying all 6 preserved local sessions (`261.1 s` total, `151.5 s` active play, `3,411` unique camera observations) through the Milestone 1+2 `Camera` and `Simulation` pipeline (`scripts/review-recorded-anchors.ts`):

- **Seated `resetSafe` framing pass rate:**
  - Comfortable active per-hand observations (`n = 3,659`): **`71.82%` (`2,628 / 3,659`) → `91.86%` (`3,361 / 3,659`)** (`+20.04 pp`; rejections cut `28.18% → 8.14%`).
  - Comfortable active two-hand simultaneous frames (`n = 1,742`, gating `HandsFreeGate` and `RecoveryGate`): **`55.97%` (`975 / 1,742`) → `87.66%` (`1,527 / 1,742`)** (`+31.69 pp`; seated centered Clip 5 `c765d68e` rose **`40.61% → 99.72%`**, Clip 4 `31872ed4` **`65.26% → 97.08%`**).
  - All tracked observations: per-hand **`69.29% → 85.37%`** (`n = 6,092`); two-hand **`52.77% → 78.23%`** (`n = 3,000`).
- **Postural stability (`maxTorsoAngle` & inversions):**
  - Global max **`0.1551 rad`** across all 7 attempts (`0.0365, 0.1551, 0.0598, 0.1192, 0.0518, 0.0807, 0.0310 rad`), strictly **`<= 0.20 rad`** with **`0` inversions** (compared to `7.4428 rad` and `153` inverted frames in original Clip 6).
- **Overload slips:**
  - Reduced **`25 → 4` (`-84.0%`)** across all 6 recordings, with **`0` overload slips across all 3 centered sessions (`31872ed4`, `c765d68e`, `6c0b341d` — `11 → 0`)**.
- **Clip 6 (`6c0b341d`) Attempt 2 (`48.70s` free-hand recenter):**
  - Passing `held` resets the dropped free left-hand offset (`held = { left: false, right: true }`) from hip-pinned `(-0.1903, -0.7193)` (`-0.560 m` in original telemetry) to chest-ready **`(-0.18, 0.42)`**, restoring upward reach (`maxLeftOffsetY = +0.7447 m`, `maxLeftHandY = 1.2148 m`, `minMove0Dist = 0.1279 m`), achieving **2 catches** (including `move-0` `"Secure catch"` at `50.80s` / `tick 830`), and remaining `playing` through `tick 1934` (`0` slips) instead of falling at `tick 1125`.

*Scope caveat:* Counterfactual replay feeds recorded landmarks from earlier builds into updated control/physics code without closed-loop human visual reaction; it validates specific regression fixes rather than claiming human route completions.

## Live browser rendering, 60+ FPS performance & GitHub Pages verification

Executed locally against `http://127.0.0.1:4318` (`npm run web:check`), under an ephemeral `/crux-motion/` subpath (`node scripts/validate-web.mjs`), and live over HTTPS against `https://superjay0208.github.io/crux-motion/` and `https://superjay0208.github.io/` in Microsoft Edge (`Edg/157.0.0.0`):

- **120 Hz simulation benchmark ([perf-benchmark.json](perf-benchmark.json)):** `72,000` steps (`600 s` simulated across `AnchorRig` + `Rig`) completed in **`1,836.6 ms` wall (`326.7×` realtime)**; combined **`mean = 0.02511 ms`**, `p50 = 0.0229 ms`, **`p95 = 0.0366 ms`** (`AnchorRig` `p95 = 0.0335 ms`, `Rig` `p95 = 0.0398 ms`), `p99 = 0.0544 ms`, `heapDelta = 18.34 MB`.
- **Live HTTPS load & lazy asset budget ([web-live-perf.json](web-live-perf.json), [live-crux-motion.jpg](screenshots/live-crux-motion.jpg)):** self-hosted `"Fredoka"`, `"Bebas Neue"`, and `"Display"` TrueType fonts verified, `12` open boulders on `#front-boulder-grid`, and **`0` `.task`/`.wasm` camera model assets fetched on landing** (lazy-loaded strictly for Camera mode and `/diagnostics.html`).
- **Continuous 180-frame simulation + Canvas 2D frame-time gate:**
  - **Local `/crux-motion/` subpath ([web-subpath-perf.json](web-subpath-perf.json)):** `domContentLoadedMs = 85.3 ms`, `loadEventMs = 101.5 ms`; Intro Showcase **`59.15 FPS`** vsync (`frameDeltaP50 = 16.7 ms`, `frameDeltaP95 = 16.8 ms`, **`frameWorkMean = 1.16 ms`**, `frameWorkP95 = 1.5 ms`, `0` long tasks); Practice Climb **`59.73 FPS`** vsync (`frameDeltaP50 = 16.7 ms`, `frameDeltaP95 = 16.8 ms`, **`frameWorkMean = 1.46 ms`**, `frameWorkP95 = 1.8 ms`, `0` long tasks).
  - **Live GitHub Pages (`https://superjay0208.github.io/crux-motion/`):** `domContentLoadedMs = 376.7 ms`, `loadEventMs = 571.4 ms`, `fcpMs = 848 ms`, `350.4 KB` compressed (`9` requests incl. 4 OFL `.ttf` fonts, `0` `.task`/`.wasm` camera fetches); Intro Showcase **`59.74 FPS`** vsync (`frameDeltaP50 = 16.7 ms`, `frameDeltaP95 = 16.8 ms`, **`frameWorkMean = 1.16 ms`**, `frameWorkP95 = 1.5 ms`, `0` long tasks); Practice Climb **`59.73 FPS`** vsync (`frameDeltaP50 = 16.7 ms`, `frameDeltaP95 = 16.8 ms`, **`frameWorkMean = 1.45 ms`**, `frameWorkP95 = 1.8 ms`, `0` long tasks; [web-live-perf.json](web-live-perf.json)).
- **Zero runtime/network anomalies:** zero `pageerror` events, zero `console.error` messages, zero HTTP 4xx/5xx responses, and zero third-party/external requests across both local loopback and live `superjay0208.github.io`.
- **Offline & live HTTPS GPU worker inference (`/diagnostics.html`):** both `paired` (`PoseLandmarker` + `HandLandmarker`) and `holistic` (`HolisticLandmarker`) initialized with **`delegate: "GPU"`** and completed 5 blank frames (`paired` steady-state **`16.90 ms`** live / `17.08 ms` local; `holistic` steady-state **`10.65 ms`** live / `10.22 ms` local; [model-smoke.json](model-smoke.json)). Blank-frame GPU timings verify WebGL/WASM worker execution, not live webcam person-tracking throughput.
- **Visual, responsive, dyno impact & live portfolio verification:** responsive bounds (including `#stamina-panel`) passed at `1280×720` (DPR `1` and `1.25`) and `1024×640` (DPR `1`). Inspected screenshots confirm warm limestone topo typography & 12-boulder landing grid ([landing-desktop.jpg](screenshots/landing-desktop.jpg), [live-crux-motion.jpg](screenshots/live-crux-motion.jpg)), sculpted Jug/Crimp/Pinch holds + live 4-class gesture bars ([grip-lab-desktop.jpg](screenshots/grip-lab-desktop.jpg)), anatomical terracotta climber + diegetic stamina arcs + `#stamina-panel` ([game-desktop.jpg](screenshots/game-desktop.jpg)), crossed-arm depth sorting on `Cross-Body` + `· straining!` warnings ([cross-current-beta.jpg](screenshots/cross-current-beta.jpg)), `Launchpad` two-hand dyno impact shockwaves + radial speed lines + `DYNO CAUGHT!` / `DYNO LAUNCH!` callouts ([dyno-impact.jpg](screenshots/dyno-impact.jpg)), and live 3-card portfolio alignment + click-through on `https://superjay0208.github.io/` ([portfolio-live.jpg](screenshots/portfolio-live.jpg)).

## Sources and local data

Imported BSD OneEuroFilter, MIT open-source-hands, MIT GorillaLocomotion, and MIT Godot XR Tools notices ship in `game/dist/licenses/` and are verified over HTTP ([port manifest](../research/PORT_MANIFEST.json), [THIRD_PARTY.md](../THIRD_PARTY.md)). Normal play records no media; explicit test recordings stay under Git-ignored `personal-recordings/`, and `/api/recordings/*` rejects foreign origins and direct reads (`403`).
