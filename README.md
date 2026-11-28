# Crux Motion

Crux Motion is a local and browser-hosted camera-controlled 2D bouldering game. Chalk up, reach, cross arms, form real grip gestures, manage forearm pump, swing, and launch two-hand dynos across twenty open-selection boulder problems (`B1`–`B6`). It builds on local Crux, Chalk Sandbox movement lessons, and CruxScope tracking discipline.

- **Play in browser (GitHub Pages):** [https://superjay0208.github.io/crux-motion/](https://superjay0208.github.io/crux-motion/) (all 20 boulders are open on landing. Link directly to any route using `?route=motion-01` through `?route=motion-20`.)
- **Personal website portfolio:** [https://superjay0208.github.io/](https://superjay0208.github.io/)

**Boulder atlas.** Twenty boulders cross Ember Canyon, Tide Grotto, High Divide and El Capitan. Choose a card to watch its inked route diagram open onto the wall. Cards and playable holds share their coordinates, including both lines on Split Decision. The map reveal respects reduced motion.

![The illustrated boulder atlas and playable canyon wall](validation/screenshots/landing-desktop.jpg)

The webcam preview shows the full camera image and can expand during play. Seven boulders have new layouts. Cross-Body requires crossing your arms while hanging, Under the Roof requires a palm-up undercling, and Launchpad, Ricochet, Vice Grip, and The King Line require a marked two-hand dyno before matching TOP. The first four boulders teach the basic grips and reaches. [Control and route checks](validation/REPORT.md)

The marker beside the next hold names the grip and palm angle. After a camera fall, hold two Jug fists near your chest until the retry bar fills, then keep them visible through the countdown. The results buttons remain available for reviewing or saving the attempt. Local test recordings retain their original result screen.

## Featured climbs

- **Switchback** gives you a long rail with room for both hands. Let the right hand take your weight and reach with the left, or cross straight to HIGH. A quick pull with one hand can set up a deadpoint near the crest. LOW offers a shorter reach. The result prints your catches in order, including which hand took each hold. [Climb Switchback](https://superjay0208.github.io/crux-motion/?route=motion-19)
- **Granite Lip** starts with a Sloper. Make a Jug fist to catch it, then follow the chalk arrow back under the stone if it starts to slip. In camera mode, open **Grip lab → Open Sloper trial** to compare the default fist with **Try curved Sloper grip**. With the curved grip selected, keep your fingers together and gently curved to catch. Spread them straight to release. [Climb Granite Lip](https://superjay0208.github.io/crux-motion/?route=motion-20)
- [Ricochet rehearsal](https://superjay0208.github.io/crux-motion/?experience=rehearsal) starts at the matched launch jug. Swing right and catch the landing. The result prints your flight and a cue for the next attempt. In camera mode, return two Jug fists to chest height after a miss to go again. After a catch, lower or open your hands first. Rehearsal catches have their own tally.
- [The Undertow](https://superjay0208.github.io/crux-motion/?route=motion-18) follows four jugs around a sea-cave opening. From SHELF, a qualifying rightward dyno reaches the rail across it. A clear inks your actual line, and clearing both ways prints a comparison. Moving to another hold counts as one move, including retracing a hold. Matching the same hold leaves the count as it was.
- [Freerider outing](https://superjay0208.github.io/crux-motion/?experience=freerider) links Hollow Flake and Monster Offwidth. Rest at the ledge and bookmark your place or continue. Camera players can lower or open both hands, then show two Jug fists to start the next pitch.

## Freerider on El Capitan

Five upper-body boulders follow landmarks from Alex Honnold’s June 3, 2017 ascent. Freeblast Slab bends back left across small edges. Hollow Flake drops into a traverse, Monster Offwidth alternates opposing pinches, the Boulder Problem translates the kick into a wide hand transfer, and Enduro Corner strings together six catches. Touch every marked hold and match TOP to finish each section. The right-hand schematic highlights the active landmark. Its ring advances with each new hold and reaches the end of the segment on completion. Coordinates and grips are game adaptations. [Start Freeblast Slab](https://superjay0208.github.io/crux-motion/?route=motion-13) · [Honnold’s account and annotated wall photograph](https://publications.americanalpineclub.org/articles/13201214748/Freerider)

<details><summary>Yosemite background artwork</summary>

The built-in ImageGen tool generated the [granite plate](game/src/render/freerider.webp) from this prompt.

Landscape game background, vintage four-colour screenprint of Yosemite from high on the southwest face of El Capitan, looking obliquely across the vertical granite. The middle and right two thirds form a broad uninterrupted muted blue-grey granite face in cool shade, a few long tapering dark flake fissures and fine dry-brush grain. At the far left edge only, a sunlit profile of Cathedral Rocks, distant valley pines and a sliver of golden morning sky give a dizzying sense of height. Posterized warm ivory, smoky indigo, pine and ochre, rugged cut-paper silhouettes. No climbers, holds, lettering, topo lines, frame or logos. Wide composition, readable quiet centre for gameplay.

</details>

## Play in browser or locally

Open [https://superjay0208.github.io/crux-motion/](https://superjay0208.github.io/crux-motion/) in a current desktop Chromium browser (verified in Microsoft Edge), or double-click [run.bat](run.bat) to play locally at `http://127.0.0.1:4318/` (keeping its server window open while playing). All 20 boulders (`01 Warmup Buckets` through `20 Granite Lip`) are unlocked directly on the landing topo grid—click any problem card to preview its live 120 Hz physical beta on the wall or jump straight in. All webcam inference runs 100% locally in your browser via WebAssembly/WebGL workers—heavy MediaPipe `.task`/`.wasm` assets load lazily only when entering Camera mode or `/diagnostics.html`. For local play, the prebuilt release is in `game/dist/` and requires Node 24 or newer.

Choose **Climb with webcam**. Start with relaxed Jug fists near your chest, with shoulders, elbows, and both hands visible. Camera frames are scheduled via `requestVideoFrameCallback` and downscaled to bitmaps up to 640 pixels wide at the camera’s native aspect ratio before worker transfer to reduce pixel-copy latency while preserving GPU acceleration (with automatic CPU fallback). Crux Motion uses **three distinct climbing grips plus Open release** with a live confidence bar for each input. In Standard mode each hold calls for its named grip, and Granite Lip uses a Jug fist on its Sloper by default. The base confidence bars are (`JUG`, `CRIMP`, `PINCH`, `OPEN`):
- **Jug (`✊` emerald `#2fb370`):** relaxed closed fist.
- **Crimp (`⌐` ochre `#eb9c28`):** arched claw hook (finger joints bent sharply, palm open).
- **Pinch (`⊂` vermilion `#e55938`):** thumb and index fingertips pinched out in front (beak / O-pinch clamp; rolled closed fists are guarded against misclassifying as Pinch).
- **Release (Open):** all five fingers extended straight and spread wide (`260 ms` post-ready continuity bridges transient closed-fist landmark dropouts while velocity-aware uncurling and `GestureLatch` 1-frame promotion trigger `0 ms` intentional releases and airborne catches).
**Calibrate** optionally records personal grip prototypes and Undercling (`scoop`) / `sidepull` palm orientations; its first step can swap L/R labels.

**Hand anchors and two-hand dynos:** **Hand anchors** is the default controller (`comfortGain = 2.1`, `motionGain = 1.30`, with C1-continuous progressive stroke boost for compact desk framing). A free hand follows your mapped wrist; moving a planted fist pulls the body in the opposite direction, weighting the upper pulling hand smoothly on split-height holds (`|Δy| > 0.20 m`) and guarding against accidental upward-sweep snags on lower start/visited holds. While both hands hold, building compact upward **Push-Up** drive (`effectiveVy / 0.33`) or horizontal **Swing** drive (`|effectiveVx| / 0.35`) charges `dynoReady` over a zero-allocation **`60`-tick (`0.50 s`)** rolling peak window (`0` artificial boost from stationary dead-hangs, no premature spring-settling wipe) and previews a **7-dot ballistic launch arc** (`t = 0.05..0.35 s`) plus `dynoWindowRemaining` ring. Entering `dynoReady` during live climbs triggers **Dyno Focus** (`0.38×` bullet-time for up to `0.62 s` wall-clock—giving ~18–20 real webcam frames in `~28` sim ticks to open both hands, snapping immediately back to `1.0×` on release, plus `0.54×` **Apex Catch Focus** near target holds; toggleable in Settings). Spreading **both** hands intentionally within **`<= 34` ticks (`~283 ms`, stagger-safe with sag-compensated peak lock)** launches a two-hand ballistic dyno (`camera.assistDynoFlight` smoothly re-indexes downward-pulled hands for comfortable chest-height overhead catching, paired with `+0.04 m` dyno catch grace and a **`12`-tick (`100 ms`) airborne coyote catch** buffer); catching near the apex (`|vy| < 0.95 m/s`) awards an **Apex Deadpoint bonus** (35% lower catch shock + `APEX DYNO!` callout). To finish, match both hands on TOP for 0.35 seconds after fulfilling any move called out on the wall. On a marked dyno, launch from the indicated pair and make your first airborne catch on the marked target.

**Strategic Stamina & Forearm Pump:** the field-guide panel shows overall stamina and each forearm’s reserve. Forearm `reserve` drains by hold intensity (`1.0×` Jug, `1.7×` Pinch, `2.8×` Crimp) and load, triggering forearm tremor and `PUMPED!` warnings below `35%`; lowering a free hand below shoulder height (`SHAKING OUT`) recovers forearm pump (`+0.085/s`), while matching or resting on `REST` jugs recovers Core Stamina (`+0.012/s`).

**Recenter during a climb.** transient bottom-edge pulls and brief dynamic occlusions never interrupt a climb—`frameEdge` (`x < 0.018 / > 0.982`, `y < 0.018 / > 0.988`) requires `>= 650 ms` stationary persistence (and is suppressed during active dynos), `poseWrist` fallback tracks down to `0.38` visibility, and `InputProtection` bridges up to `750 ms` of missing hand detections (`850 ms` frame-age budget during dynos). Sustained edge parking or tracking loss freezes the climb safely: bring both wrists inside the green guide (`x ∈ 0.04..0.96`, `y ∈ 0.06..0.96`), match your held grips, and settle for about 0.7 seconds. Hand anchors rebases held hands on their contacts while resetting any dropped free hand to a comfortable chest-ready offset (`±0.18, 0.42 m`) so upward reach is never stranded. **Recenter hands · C** triggers the same flow manually.

**Starting and resuming:** click **Begin climb** or **Resume climb** once, put the mouse down, then return both hands to view. Once held grips match, a visible 3–2–1 countdown centers your pose and starts the simulation. **Cancel start**, Escape, opening a menu, or leaving the window cancels a pending start.

**Catch cues.** A chalk print beside the wrist shows which hand is planted. A short rock click marks each catch. Toggle **Catch cues** in Settings to compare the two presentations on Warmup Buckets. The print stays visible in reduced motion and with sound muted.

**Assisted climb** accepts any clear grasp on most holds and provides a small aim assist. Standard and Assisted records are stored separately. Camera and Practice show a single climber. Select **Watch beta** to leave an attempt and view a route demonstration.

**Practice controls:** drag a wrist on the wall to reach and release the pointer to catch with the selected grip. Hold `W` / `Space` / `↑` to pull down (`0.16 m`), `S` / `Shift` / `↓` to extend, and `A` / `D` or `←` / `→` to sweep horizontally (`±0.42 m`) to charge swing or push-up dynos. Press `V` (or click **Release both hands (Dyno) · V**) to release both hands simultaneously into flight; while airborne, moving the pointer aims both hands symmetrically (`±0.085 m`) and clicking or pressing `G` arms both hands to catch. `Q` / `E` releases left/right individually, `X` switches the selected hand, `1–3` selects a grip (`1` Jug, `2` Crimp, `3` Pinch), `O` turns the palm (`upright`, `scoop`, `sidepull`), `P` pauses, and `R` retries when the wall has focus. Settings also let practice sessions switch between classic **Joint motors** and **Hand anchors · swing**. **Watch beta** plays a verified physical demonstration (`ATTEMPT REVIEW`) without awarding progress; **Grip lab** (with live 4-class gesture bars), attempt review, semantic replay export, and checkpoint practice are available at any time.

**Wall and climber.** The climber faces the wall. Printed torso, arms and trouser legs follow the physics rig through crossed reaches and tucked dynos. Four illustrated rock silhouettes identify jugs, crimps, pinches and TOP. A catch scatters chalk along the impulse direction. Ricochet crosses 0.91 metres right, and Vice Grip crosses 0.78 metres left before the upper sidepull. Both routes require a charged release toward the marked landing.

Ordinary play processes camera frames locally without saving video. **Record a local play test** explicitly records a 60-second split-screen WebM with camera, game, game sound, and diagnostics (never microphone audio): when running via the local server (`127.0.0.1`), it writes to Git-ignored `personal-recordings/<session>/`; when hosted statically on GitHub Pages, it skips `/api/recordings/*` cleanly (`0` HTTP errors) and provides instant in-browser video + JSON diagnostic downloads. See [recorded test instructions](validation/RECORDED_TESTS.md).

## Develop and verify

From `game/`:

```powershell
npm ci
npm run assets:prepare
npm run check
npm run campaign:check
npx tsx scripts/benchmark-perf.ts
npm run build
npm run web:check
node scripts/validate-web.mjs
```

- `assets:prepare` verifies pinned official `@mediapipe/tasks-vision@0.10.32` models (`pose`, `hand`, `holistic`) and matching SIMD/fallback WASM binaries.
- `check` runs `tsc --noEmit` and **131** Vitest unit, physics, dyno-momentum, Dyno Focus slow-mo, `assistDynoFlight`, 4-class gesture-margin, stamina, centering, playability, and recording-isolation tests including mandatory route transfers.
- `campaign:check` solves all **12** sloper-free boulders (`B1`–`B6`) under both `anchors` and legacy `motors` (**24/24** climbs) and verifies 100% identical fresh replays.
- `benchmark-perf.ts` benchmarks **72,000** 120 Hz simulation steps (`600 s` simulated across `AnchorRig` + `Rig` in `1.84 s` wall, **`326.7×` realtime**, combined **`p95 = 0.0366 ms`** vs `< 1.0 ms` budget; [validation/perf-benchmark.json](validation/perf-benchmark.json)).
- `web:check` launches the standalone server (`127.0.0.1:4318`) and runs **17** Playwright E2E and HTTP asset checks in Microsoft Edge—covering asset hashes, self-hosted TrueType fonts (`Fredoka`, `Bebas Neue`, `BarlowCondensed`), offline-only network guards, zero 4xx/5xx responses, 12-boulder field guide and three illustrated mobile previews, Practice stamina HUD + 3 grips, Grip Lab 4-class gesture meter, Watch Beta (`Warmup Buckets` & `Cross-Body`), `Launchpad` (`?route=motion-07`) dyno charge + `0.38×` Dyno Focus bullet-time + simultaneous `KeyV`/`#release-both` launch + catch impact frames, `#dyno-slowmo-toggle` & Assisted/Practice-Anchor settings, `1280×720` (DPR 1 & 1.25) and `1024×640` responsive bounds (including `#stamina-panel`), desktop and phone webcam preview sizing with a generated 4:3 feed, and real GPU worker inference across both `paired` and `holistic` providers on `/diagnostics.html`.
- `validate-web.mjs` verifies `game/dist/` under the `/crux-motion/` subpath (or live `--url=https://superjay0208.github.io/crux-motion/`), enforcing self-hosted font loading (`Fredoka`, `Bebas Neue`, `Display`), 20 open landing boulders, lazy camera model loading (`0` `.task`/`.wasm` fetched on landing), 180-frame simulation and rendering profiles, `?route=motion-09` (`Split Decision`) deep-linking, reload persistence, and GPU worker execution ([validation/web-subpath-perf.json](validation/web-subpath-perf.json), [validation/web-live-perf.json](validation/web-live-perf.json)).

Automated tests, pilot solutions, and counterfactual landmark replays verify implementation correctness and mechanics, not live human playability. Dependency notices: [THIRD_PARTY.md](THIRD_PARTY.md). Current verification evidence: [validation/REPORT.md](validation/REPORT.md) and [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

## Original design handoff

1. [Goal and completion criteria](GOAL.md)
2. [Existing projects and reuse decisions](docs/00-existing-projects.md)
3. [Game design and controls](docs/01-game-design.md)
4. [Camera tracking and gestures](docs/02-camera-and-gestures.md)
5. [Physics and dynos](docs/03-physics-and-dynos.md)
6. [Levels and presentation](docs/04-levels-and-feedback.md)
7. [Architecture and data contracts](docs/05-architecture-and-contracts.md)
8. [Implementation sequence and acceptance](docs/06-delivery-and-validation.md)
9. [Research sources and decision record](research/SOURCES.md)
10. [Forensic webcam telemetry & game-feel research](research/GAME_FEEL_AND_WEBCAM_RESEARCH.md)
11. [UI, typography, anatomical climber & art direction research](research/UI_AND_ART_DIRECTION.md)

[CODING_AGENT_PROMPT.md](CODING_AGENT_PROMPT.md) is the original assignment prompt.

## Important distinctions

**Local Crux** means `D:/Climbing/crux`. **Roblox CRUX** means the user's reference, *CRUX: Rock Climbing* by SKR Studio ([Roblox experience 74351664806300](https://www.roblox.com/games/74351664806300/CRUX-Rock-Climbing)). They are separate projects. All Crux Motion implementation stays inside `D:/Climbing/crux-motion/`.
