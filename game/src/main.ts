import "./style.css";
import { Simulation } from "./core/Simulation";
import { AnchorRig } from "./core/AnchorRig";
import { validateReplay } from "./core/replay";
import { routes, ricochetRehearsal, gripNames, gripCues, holdAction } from "./core/levels";
import {
  hands,
  holdPatch,
  initialInputs,
  type Hand,
  type Grip,
  type Inputs,
  type Replay,
  type Route,
} from "./core/types";
import { v, sub, dist, clamp, add } from "./core/math";
import { Renderer } from "./render/Renderer";
import { paintRouteCard, sectors } from "./render/Topo";
import { printDyno, dynoFeedback, printClimbedLines, printTransfers, recordLine, type LineBook } from "./render/AttemptPrint";
import { FreeriderMap, wallNote } from "./render/FreeriderMap";
import { AudioFeedback } from "./render/Audio";
import { Camera, orientationFeatures, returnGuide } from "./tracking/Camera";
import { HandsFreeGate } from "./tracking/HandsFreeGate";
import { RecoveryGate } from "./tracking/RecoveryGate";
import { validFeatures, type ClassScores, type Features } from "./tracking/gestures";
import { InputProtection, ARM_REACH } from "./tracking/motion";
import {
  TestRecorder,
  testPrompt,
  testIsPreparing,
  isLocalRecordingServer,
  type TestScenario,
} from "./debug/Recorder";
import type { TestFrame, TestHand } from "./debug/analysis";

const holdKindColor: Record<Grip, string> = {
  jug: "#2fb370",
  crimp: "#eb9c28",
  pinch: "#e55938",
  sloper: "#a79bab",
  release: "#4d8ef7",
  unknown: "#9c9183",
};

function holdDotsHtml(holds: (typeof routes)[number]["holds"]): string {
  const kinds = (["jug", "crimp", "pinch", "sloper"] as const).filter((k) =>
    holds.some((h) => !h.finish && h.label !== "START" && h.kind === k),
  );
  const shown = kinds.length ? kinds : (["jug"] as const);
  return `<span class="hold-dots">${shown
    .map(
      (k) =>
        `<i style="background:${holdKindColor[k]}" title="${gripNames[k]}"></i>`,
    )
    .join("")}</span>`;
}

const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = `<header class="masthead"><a class="wordmark" href="#" aria-label="Crux Motion home"><span class="mark">▲</span> CRUX<span class="wordmark-motion">MOTION</span></a><button class="text-button" id="about-button">How to climb <span>↗</span></button></header>
<main class="shell"><section class="intro" id="intro"><h1>Boulder <em>atlas.</em></h1><p class="intro-copy">Climb with your hands. From the canyon floor to El Capitan. Choose a boulder and trace its line.</p><div class="launch-actions"><button class="primary" id="camera-start">Climb with webcam <span>↗</span></button><button class="secondary" id="practice-start">Practice with mouse &amp; keys <span>→</span></button></div><p class="privacy-note">Camera tracking runs on your device.</p><div class="front-boulder-section" id="front-boulder-section"><div class="front-boulder-header"><span>CHOOSE A BOULDER</span><span id="intro-cleared-count">0 / ${routes.length} SENT</span></div><div class="front-boulder-grid" id="front-boulder-grid"></div></div></section>
<section class="wall-wrap"><div class="wall-top"><span id="wall-label">01 / WARMUP BUCKETS</span><span id="wall-top-right">120 HZ PHYSICS · MATCH TOP</span></div><canvas id="wall" aria-label="Physical climbing wall and climber"></canvas><div class="wall-caption" id="wall-caption"><span class="tiny-tag">01 / WARMUP BUCKETS</span><span>B1 · Jugs</span></div><div class="game-overlay hidden" id="game-overlay"></div><div class="wall-legend"><span><i style="background:#2fb370"></i> JUG</span><span><i style="background:#eb9c28"></i> CRIMP</span><span><i style="background:#e55938"></i> PINCH</span><span><i style="background:#f5ede0"></i> TOP (MATCH)</span><span>↥ UNDERCLING</span></div></section>
<aside class="play-panel hidden" id="play-panel"><div class="eyebrow" id="session-mode">PRACTICE SESSION</div><h2 id="route-name">Warmup Buckets</h2><p class="panel-subtitle" id="route-subtitle"></p><div class="route-progress"><span id="progress-label">Match TOP to send · 0/3 holds</span><span id="clock">00:00</span><div class="progress-track"><i id="progress-fill"></i></div></div><div class="stamina-panel" id="stamina-panel"><div class="stamina-header"><span>STAMINA &amp; PUMP</span><strong id="stamina-state">FRESH · 100%</strong></div><div class="stamina-bar" id="core-stamina-bar"><i class="stamina-fill" id="core-stamina-fill" style="width:100%"></i></div><div class="stamina-limbs"><div class="stamina-limb"><span>L FOREARM <b id="left-pump-pct">100%</b></span><div class="meter"><i id="stamina-left-fill" style="width:100%"></i></div></div><div class="stamina-limb"><span>R FOREARM <b id="right-pump-pct">100%</b></span><div class="meter"><i id="stamina-right-fill" style="width:100%"></i></div></div></div></div><section id="freerider-map" aria-label="Freerider route map" hidden></section><div class="coach-card"><span class="eyebrow">ROUTE BETA</span><p id="hint"></p></div><div class="hand-cards"><button class="hand-card selected" data-hand="left"><span>LEFT HAND <b>L</b></span><strong id="left-grip">${gripNames.jug}</strong><div class="meter"><i id="left-reserve"></i></div><small id="left-contact">Holding</small></button><button class="hand-card" data-hand="right"><span>RIGHT HAND <b>R</b></span><strong id="right-grip">${gripNames.jug}</strong><div class="meter"><i id="right-reserve"></i></div><small id="right-contact">Holding</small></button></div><div class="gesture-bars hidden" id="gesture-bars" aria-label="Live 4-class gesture confidence"><div class="gesture-bar" data-gesture-class="jug"><span class="gesture-bar-head"><b>JUG</b><em id="score-jug">0%</em></span><div class="bar-track"><i id="bar-jug" style="width:0%"></i></div></div><div class="gesture-bar" data-gesture-class="crimp"><span class="gesture-bar-head"><b>CRIMP</b><em id="score-crimp">0%</em></span><div class="bar-track"><i id="bar-crimp" style="width:0%"></i></div></div><div class="gesture-bar" data-gesture-class="pinch"><span class="gesture-bar-head"><b>PINCH</b><em id="score-pinch">0%</em></span><div class="bar-track"><i id="bar-pinch" style="width:0%"></i></div></div><div class="gesture-bar" data-gesture-class="release"><span class="gesture-bar-head"><b>OPEN</b><em id="score-release">0%</em></span><div class="bar-track"><i id="bar-release" style="width:0%"></i></div></div></div><div class="grip-selector" id="grip-selector"><label>GRIP SHAPE <span>1–3</span></label>${(["jug", "crimp", "pinch"] as Grip[]).map((g, i) => `<button data-grip="${g}" class="grip-option ${i === 0 ? "active" : ""}" title="${i + 1}: ${gripNames[g]}"><span class="grip-symbol" aria-hidden="true"></span>${gripNames[g]}</button>`).join("")}</div><button class="release-button" id="release-hand">Release selected hand <span>Q / E</span></button><button class="dual-release-button" id="release-both">Release both hands (Dyno) <span>· V</span></button><div class="camera-preview hidden" id="camera-preview"></div><p class="camera-status" id="camera-status"></p><div class="session-tools"><button id="calibrate-button">Calibrate</button><button id="lab-button">Grip lab ↗</button><button id="settings-button" aria-label="Open settings">⚙</button></div><div class="controls-note" id="controls-note">Drag a wrist to reach. W / Space pulls; S / Shift extends.<br>Q / E releases L / R · V dynos · 1–3 picks grip.</div><div class="panel-bottom"><button class="icon-button" id="prev-route" aria-label="Previous boulder" title="Previous boulder">‹</button><button class="icon-button" id="retry" aria-label="Retry route">↻</button><button class="icon-button" id="pause" aria-label="Pause or resume">Ⅱ</button><button class="secondary compact" id="routes-button">All routes <span>↗</span></button><button class="icon-button" id="next-route" aria-label="Next boulder" title="Next boulder">›</button></div></aside></main>
<dialog id="modal"><button class="modal-close" id="modal-close" aria-label="Close dialog">×</button><div id="modal-content"></div></dialog>`;
const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const canvas = el<HTMLCanvasElement>("wall"),
  renderer = new Renderer(canvas),
  audio = new AudioFeedback(),
  camera = new Camera();
const testRecorder = new TestRecorder();
const sloperLegend = document.createElement("span");
sloperLegend.className = "hidden";
sloperLegend.innerHTML = '<i style="background:#a79bab"></i> SLOPER';
document.querySelector(".wall-legend")!.children[2].after(sloperLegend);
let testStartQueued = false;
let recordedSim: Simulation | null = null;
let recordedEvent = 0;
let reviewVideoUrl = "";
canvas.tabIndex = 0;
function parseRouteParam(raw: string | null): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  const byId = routes.findIndex((r) => r.id.toLowerCase() === cleaned);
  if (byId >= 0) return byId;
  if (/^\d+$/.test(cleaned)) {
    const n = Number(cleaned);
    if (n >= 1 && n <= routes.length) return n - 1;
  }
  return null;
}
const initialUrlParams = new URLSearchParams(location.search);
const ricochetIndex = routes.findIndex(route => route.id === "motion-10");
const hollowIndex = routes.findIndex(route => route.id === "motion-14");
const monsterIndex = hollowIndex + 1;
const switchbackIndex = routes.findIndex(route => !!route.handoff);
const sloperIndex = routes.findIndex(route => route.goal === "sloper");
let curvedSloperTrial = initialUrlParams.get("sloper") === "curved";
const requestedExperience = initialUrlParams.get("experience");
let experience = requestedExperience === "rehearsal" || requestedExperience === "freerider" ? requestedExperience : "";
let resumeLedge = experience === "freerider" && initialUrlParams.get("from") === "ledge";
let onLedge = false;
let ledgeRested = false;
let drillRested = false;
let lastDrillTrackingGap = -Infinity;
const deepLinkRoute = experience === "rehearsal" ? ricochetIndex
  : experience === "freerider" ? hollowIndex : parseRouteParam(initialUrlParams.get("route"));
const deepLinkMode = initialUrlParams.get("mode")?.trim().toLowerCase() ?? "";
const introDemoCache = new Map<string, Replay>();
let introReplay: Replay | null = null,
  introReplayCursor = 0,
  introHoldElapsed = 0,
  introLoading = false,
  introGen = 0;
let index = deepLinkRoute ?? 0,
  sim = new Simulation(routes[index]),
  selected: Hand = "left",
  grip: Grip = "jug",
  mode: "intro" | "practice" | "camera" = "intro",
  inputs = initialInputs(),
  dragging = false,
  pointer = v(),
  pointerActive = false,
  pull = false,
  extend = false,
  swayLeft = false,
  swayRight = false,
  replay: Replay | null = null,
  replayIndex = 0,
  review = false,
  lab = false;
let last = performance.now(),
  accumulator = 0,
  hitStopRemaining = 0,
  currentTimeScale = 1,
  dynoFocusRemaining = 0,
  dynoFocusCooldown = 0,
  prevDynoReadyForFocus = false,
  apexFocusUsed = 0,
  wasDynoLaunch = false,
  lastKnownDynoVector = v(),
  lastCatchCountForFocus = 0,
  recentHeldHolds: Record<Hand, string | null> = { left: null, right: null },
  launchHoldIds = new Set<string>(),
  lastHud = 0,
  lastDynoReady = false,
  lastState = "",
  lastSeen = 0,
  lastCheckpoint = 0,
  seenVisited = 0;
function resetDynoFocusState() {
  currentTimeScale = 1;
  dynoFocusRemaining = 0;
  dynoFocusCooldown = 0;
  prevDynoReadyForFocus = sim.dynoReady;
  apexFocusUsed = 0;
  wasDynoLaunch = sim.dynoLaunch;
  lastKnownDynoVector = v();
  lastCatchCountForFocus = sim.catchCount;
  recentHeldHolds = {
    left: sim.contacts.left?.hold.id ?? null,
    right: sim.contacts.right?.hold.id ?? null,
  };
  launchHoldIds = new Set<string>();
  renderer.dynoFocus = 0;
}
let calibrationStep = 0,
  calibrating = false,
  calibrationSamples: Features[] = [],
  reachSamples: number[] = [];
let orientationSamples: number[][] = [];
let isReview = false;
let checkpointPractice = false;
const startGate = new HandsFreeGate();
const recoveryGate = new RecoveryGate();
const retryGate = new RecoveryGate(1400);
const ledgeGate = new RecoveryGate(900);
const inputProtection = new InputProtection();
const calibrationGate = new HandsFreeGate(3000, 300);
let calibrationCaptureStart: number | null = null;
let lastCalibrationSequence = -1;
let calibrationCounts = { left: 0, right: 0 };
function cancelHandsFree() {
  ledgeGate.cancel();
  retryGate.cancel();
  startGate.cancel();
  recoveryGate.cancel();
  calibrationGate.cancel();
  calibrationCaptureStart = null;
}
function text(id: string, value: string) {
  const target = document.getElementById(id);
  if (target && target.textContent !== value) target.textContent = value;
}
const calibrationSteps: {
  name: string;
  grip: keyof ClassScores | null;
  orientation?: "down" | "side";
  help: string;
}[] = [
  {
    name: "Find your frame",
    grip: null,
    help: "Sit or stand comfortably. Keep shoulders, elbows and both hands in view. Move your LEFT hand first, then your right. The L and R markers should follow the named hands.",
  },
  {
    name: "Comfortable reach",
    grip: null,
    help: "Reach gently above, across and beside your shoulders. Use only the space that feels comfortable. Smaller motion works too.",
  },
  {
    name: "Jug",
    grip: "jug",
    help: "Curl all fingers into a relaxed closed fist. Keep your thumb comfortable across the front. Hold both hands steady.",
  },
  {
    name: "Crimp",
    grip: "crimp",
    help: "Arched claw hook: bend your finger joints sharply while keeping your palm open, clearly distinct from a closed fist.",
  },
  {
    name: "Pinch",
    grip: "pinch",
    help: "Touch your thumb and index fingertips together out in front (beak / O-pinch clamp). Keep the remaining fingers relaxed.",
  },
  {
    name: "Spread to release",
    grip: "release",
    help: "Extend and SPREAD all five fingers straight and wide. Spread both hands together when launching a dyno.",
  },
  {
    name: "Undercling",
    grip: null,
    orientation: "down",
    help: "Curl your fingers into a Jug and turn your palms upward toward the ceiling, as if scooping under a roof lip. Hold both hands in view.",
  },
  {
    name: "Turn for a sidepull",
    grip: null,
    orientation: "side",
    help: "Turn both hands sideways in a comfortable grip. This captures your personal sidepull orientation.",
  },
];
type Save = {
  version: 1;
  cleared: string[];
  best: Record<string, number>;
  muted: boolean;
  reduced: boolean;
  assisted?: boolean;
  practiceAnchors?: boolean;
  dynoSlowMo?: boolean;
  catchCues?: boolean;
  rehearsalCatches?: Record<string, number>;
  undertowLines?: Record<string, LineBook>;
  freeriderLedge?: boolean;
  freeriderOutingSent?: boolean;
};
let save: Save = {
  version: 1,
  cleared: [],
  best: {},
  muted: false,
  reduced: renderer.reduced,
  assisted: false,
  practiceAnchors: false,
  dynoSlowMo: true,
};
try {
  const x = JSON.parse(localStorage.getItem("crux-motion:v1") || "null");
  if (x?.version === 1 && Array.isArray(x.cleared) && x.best)
    save = { ...save, ...x };
} catch {}
audio.muted = save.muted;
renderer.reduced = save.reduced;
renderer.catchCues = audio.catchCues = save.catchCues !== false;
camera.calibration.assistedGrips = !!save.assisted;
function persist() {
  try {
    localStorage.setItem("crux-motion:v1", JSON.stringify(save));
  } catch {}
}
function showModal(html: string) {
  cancelHandsFree();
  if (mode !== "intro") sim.pause();
  el("modal-content").innerHTML = html;
  el<HTMLDialogElement>("modal").showModal();
}
function closeModal() {
  cancelHandsFree();
  el<HTMLDialogElement>("modal").close();
  calibrating = false;
  if (mode === "camera" && camera.running)
    el("camera-preview").append(camera.video);
}
el("modal-close").onclick = closeModal;
el<HTMLDialogElement>("modal").addEventListener("cancel", () => {
  cancelHandsFree();
  calibrating = false;
});
el<HTMLDialogElement>("modal").addEventListener("close", () => {
  cancelHandsFree();
  document.querySelector<HTMLVideoElement>("#test-review-video")?.pause();
  calibrating = false;
  if (mode === "camera" && camera.running)
    el("camera-preview").append(camera.video);
});
function routeRecordId(route: Route) {
  return (route.revision ?? 1) > 1 ? `${route.id}@${route.revision}` : route.id;
}
function routeSaveSummary(route: Route) {
  const routeId = routeRecordId(route);
  const keys = [
    `camera:${routeId}`,
    `practice:${routeId}`,
    `camera:assisted:${routeId}`,
    `practice:assisted:${routeId}`,
  ];
  const stdCleared =
    save.cleared.includes(`camera:${routeId}`) ||
    save.cleared.includes(`practice:${routeId}`);
  const anyCleared = keys.some((k) => save.cleared.includes(k));
  let bestTime: number | undefined;
  for (const k of keys) {
    const val = save.best[k];
    if (typeof val === "number" && (bestTime === undefined || val < bestTime)) {
      bestTime = val;
    }
  }
  return { stdCleared, anyCleared, bestTime };
}
const freeriderMap = new FreeriderMap(el("freerider-map"), routes);
function renderFrontBoulderGrid() {
  const grid = document.getElementById("front-boulder-grid");
  if (!grid) return;
  let clearedTotal = 0;
  grid.innerHTML = routes
    .map((r, i) => {
      const { anyCleared, bestTime } = routeSaveSummary(r);
      if (anyCleared) clearedTotal++;
      const active = i === index;
      const tagNote = bestTime
        ? `${bestTime.toFixed(1)}s`
        : (r.subtitle.split("·")[1]?.trim() ?? r.difficulty);
      const chapter = r.sector === "freerider" && routes[i-1]?.sector !== r.sector
        ? '<div class="fr-chapter"><span>Yosemite · El Capitan</span><strong>Freerider</strong><small>Five sections from <em>Free Solo</em></small></div>' : "";
      return `${chapter}<button type="button" class="boulder-card${active ? " active" : ""}${anyCleared ? " cleared" : ""}" data-intro-route="${i}" aria-current="${active ? "true" : "false"}"><span class="boulder-card-top"><canvas class="card-topo" width="132" height="112" aria-hidden="true"></canvas><span>${String(i + 1).padStart(2, "0")}${anyCleared ? " ✓" : ""}</span><em class="boulder-grade">${r.difficulty}</em></span><strong>${r.name}</strong><small>${holdDotsHtml(r.holds)}<span>${tagNote}</span></small></button>`;
    })
    .join("");
  text("intro-cleared-count", `${clearedTotal} / ${routes.length} SENT`);
  grid.querySelectorAll<HTMLButtonElement>("[data-intro-route]").forEach((btn) => {
    const card = btn.querySelector<HTMLCanvasElement>(".card-topo");
    if (card) paintRouteCard(card, routes[Number(btn.dataset.introRoute)]);
    btn.onclick = (event) => {
      const picked = Number(btn.dataset.introRoute);
      if (!Number.isFinite(picked) || picked < 0 || picked >= routes.length) return;
      experience = "";
      resumeLedge = false;
      restoreIntroHeading();
      index = picked;
      renderFrontBoulderGrid();
      grid.querySelector<HTMLElement>(`[data-intro-route="${picked}"]`)?.focus({ preventScroll: true });
      if (event.detail > 0 && matchMedia("(max-width: 700px)").matches &&
          canvas.getBoundingClientRect().top < 0) {
        canvas.scrollIntoView({ block: "center" });
      }
      void previewIntroRoute(picked, true);
    };
  });
}
renderFrontBoulderGrid();
const experienceLinks = document.createElement("nav");
experienceLinks.className = "experience-links";
experienceLinks.setAttribute("aria-label", "Featured climbs");
function renderExperienceLinks() {
  experienceLinks.innerHTML = '<a href="?route=motion-19"><b>Switchback</b><span>Trade hands or cross through ↗</span></a>' +
    '<a href="?route=motion-20"><b>Granite Lip</b><span>Stay under the Sloper ↗</span></a>' +
    '<a href="?experience=rehearsal"><b>Ricochet rehearsal</b><span>Practice one side dyno ↗</span></a>' +
    '<a href="?route=motion-18"><b>The Undertow</b><span>Two lines through a sea cave ↗</span></a>' +
    '<a href="?experience=freerider"><b>Freerider outing</b><span>' +
    (save.freeriderOutingSent ? "Outing sent ✓" : "Hollow Flake to Monster Offwidth ↗") + '</span></a>' +
    (save.freeriderLedge ? '<a href="?experience=freerider&amp;from=ledge"><b>Resume at the ledge</b><span>Freerider outing ↗</span></a>' : "");
}
renderExperienceLinks();
document.querySelector(".privacy-note")!.after(experienceLinks);
if (experience === "rehearsal") {
  document.querySelector(".intro h1")!.textContent = "Ricochet rehearsal";
  textIntro("Start at the launch jug. Swing right, open both hands, and catch.");
}
if (experience === "freerider") {
  document.querySelector(".intro h1")!.textContent = "Freerider outing";
  textIntro("Descend to Hollow Flake, rest at the ledge, then climb the Monster Offwidth.");
}
function restoreIntroHeading() {
  document.querySelector(".intro h1")!.innerHTML = "Boulder <em>atlas.</em>";
  textIntro("Climb with your hands. From the canyon floor to El Capitan. Choose a boulder and trace its line.");
}
function textIntro(copy: string) {
  document.querySelector(".intro-copy")!.textContent = copy;
}
function updateIntroCaption(routeIdx: number) {
  const r = routes[routeIdx];
  el("wall-caption").innerHTML =
    `<span class="tiny-tag">${r.subtitle}</span><strong>${r.name}</strong>${wallNote(r) ? `<small class="fr-history">${wallNote(r)}</small>` : ""}`;
  el("wall-caption").classList.toggle("hidden", mode !== "intro");
  if (mode === "intro") {
    el("wall-label").textContent =
      sectors[r.sector ?? "canyon"].name;
    el("wall-top-right").textContent = `Boulder ${String(routeIdx + 1).padStart(2, "0")} / ${routes.length}`;
  }
}
function setIntroStaticPose(routeIdx: number) {
  introReplay = null;
  introReplayCursor = 0;
  introHoldElapsed = 0;
  introLoading = false;
  sim = new Simulation(experience === "rehearsal" ? ricochetRehearsal : routes[routeIdx]);
  sim.fatigue = false;
  sim.start();
  lastSeen = 0;
  lastState = "";
  renderer.reset();
  resetDynoFocusState();
  accumulator = 0;
  hitStopRemaining = 0;
  canvas.dataset.demoTick = "0";
  updateIntroCaption(routeIdx);
}
async function playIntroRouteByIndex(routeIdx: number, gen: number) {
  const routeId = routes[routeIdx]?.id;
  if (!routeId || mode !== "intro") return;
  if (save.reduced || experience === "rehearsal") {
    setIntroStaticPose(routeIdx);
    return;
  }
  introLoading = true;
  updateIntroCaption(routeIdx);
  try {
    let recorded = introDemoCache.get(routeId);
    if (!recorded) {
      const response = await fetch(
        `${import.meta.env.BASE_URL}solutions/${routeId}.json`,
      );
      if (!response.ok) throw new Error("Showcase unavailable");
      recorded = validateReplay(await response.json());
      introDemoCache.set(routeId, recorded);
    }
    if (gen !== introGen || mode !== "intro" || save.reduced) return;
    introReplay = recorded;
    introReplayCursor = 0;
    introHoldElapsed = 0;
    introLoading = false;
    sim = new Simulation(
      routes[routeIdx],
      "intro-demo",
      recorded.controller ?? "anchors",
    );
    sim.fatigue = true;
    sim.start();
    lastSeen = 0;
    lastState = "";
    renderer.reset();
    resetDynoFocusState();
    accumulator = 0;
    hitStopRemaining = 0;
    canvas.dataset.demoTick = "0";
    updateIntroCaption(routeIdx);
  } catch {
    if (gen !== introGen || mode !== "intro") return;
    introLoading = false;
    setIntroStaticPose(routeIdx);
  }
}
async function previewIntroRoute(routeIdx: number, reveal = false) {
  const gen = ++introGen;
  await playIntroRouteByIndex(routeIdx, gen);
  if (reveal && gen === introGen && mode === "intro") renderer.revealTopo();
}
function enter(next: "camera" | "practice") {
  introGen++;
  introReplay = null;
  introLoading = false;
  delete canvas.dataset.demoTick;
  mode = next;
  el("intro").classList.add("hidden");
  el("play-panel").classList.remove("hidden");
  document.body.classList.add("playing");
  document.body.classList.toggle("camera-play", next === "camera");
  el("camera-preview").classList.toggle("hidden", next !== "camera");
  el("grip-selector").classList.toggle("hidden", next === "camera");
  el("release-hand").classList.toggle("hidden", next === "camera");
  el("release-both").classList.toggle("hidden", next === "camera");
  el("controls-note").textContent =
    next === "camera"
      ? "Start with Jug fists near your chest. Swing or pull up, then spread BOTH hands together to dyno. Lower a free hand to shake out pump · C recenters."
      : "Drag wrist to reach. W / Space pulls; S / Shift extends; A / D swings. V dynos (both); G catches; Q / E release L / R; 1–3 grips; O turns palm.";
  audio.unlock();
  loadRoute(index);
  if (resumeLedge && experience === "freerider" && save.freeriderLedge) arriveAtLedge();
  resumeLedge = false;
}
function loadRoute(i: number) {
  leaveLedge();
  drillRested = false;
  lastDrillTrackingGap = -Infinity;
  if (experience === "freerider" && i !== hollowIndex && i !== monsterIndex) experience = "";
  cancelHandsFree();
  camera.clearCenter();
  index = i;
  renderFrontBoulderGrid();
  const useAnchors =
    mode === "camera"
      ? !camera.calibration.armMode || camera.calibration.armMode === "anchors"
      : mode === "practice" && !!save.practiceAnchors;
  if (i !== ricochetIndex && experience === "rehearsal") experience = "";
  const route = experience === "rehearsal" ? ricochetRehearsal : routes[i];
  sim = new Simulation(route, mode, useAnchors || route.rehearsal ? "anchors" : "motors");
  sim.curvedSloper = camera.curvedSloper = mode === "camera" && i === sloperIndex && curvedSloperTrial;
  camera.calibration.assistedGrips = !!save.assisted;
  if (mode === "camera" || mode === "practice") {
    sim.assisted = !!save.assisted;
  }
  inputs = initialInputs();
  selected = "left";
  grip = "jug";
  pull = extend = swayLeft = swayRight = dragging = pointerActive = false;
  review = false;
  isReview = false;
  checkpointPractice = false;
  replay = null;
  lastSeen = lastCheckpoint = seenVisited = 0;
  lastState = "";
  lastDynoReady = false;
  renderer.reset();
  resetDynoFocusState();
  audio.reset();
  inputProtection.reset();
  accumulator = 0;
  hitStopRemaining = 0;
  lab = false;
  updateLabels();
  updateSelection();
  hud();
}
function updateLabels() {
  freeriderMap.select(sim.route);
  sloperLegend.classList.toggle("hidden", !sim.route.holds.some(hold => hold.kind === "sloper"));
  updateOutingMap();
  const drillButton = document.getElementById("rehearse-dyno");
  if (drillButton) {
    drillButton.hidden = index !== ricochetIndex || isReview;
    drillButton.textContent = experience === "rehearsal" ? "Full Ricochet" : "Rehearse dyno";
  }
  el("route-name").textContent = sim.route.name;
  el("route-subtitle").textContent = sim.route.subtitle;
  text("hint", sim.curvedSloper && !isReview
    ? "Curve your fingers together to catch the Sloper. Spread them straight to release. Stay beneath the lip."
    : sim.route.hint);
  el("wall-label").textContent =
    `${String(index + 1).padStart(2, "0")} / ${sim.route.name.toUpperCase()}`;
  el("wall-caption").classList.toggle("hidden", mode !== "intro");
  el("wall-top-right").textContent =
    mode === "camera" ? "CAMERA CONTROL / LOCAL" : "PRACTICE / LOCAL";
  const baseSession = lab
    ? "GESTURE LAB"
    : review
      ? "ATTEMPT REVIEW"
      : mode === "camera"
        ? "CAMERA SESSION"
        : "PRACTICE SESSION";
  el("session-mode").textContent =
    !lab && !review && (mode === "camera" || mode === "practice") && save.assisted
      ? `${baseSession} · ASSISTED`
      : baseSession;
  lastState = "";
  overlay();
}
el("practice-start").onclick = () => enter("practice");
const sizePreview = document.createElement("button");
sizePreview.className = "preview-size";
sizePreview.type = "button";
sizePreview.textContent = "Enlarge view";
sizePreview.setAttribute("aria-pressed", "false");
sizePreview.onclick = () => {
  const expanded = document.body.classList.toggle("large-preview");
  sizePreview.setAttribute("aria-pressed", String(expanded));
  sizePreview.textContent = expanded ? "Standard view" : "Enlarge view";
};
el("camera-preview").append(sizePreview);
async function useCamera() {
  enter("camera");
  el("camera-preview").append(camera.video);
  try {
    await camera.start(camera.provider);
    sim.pause(
      "Camera ready. Reach scales to your body automatically.",
    );
    if (onLedge) audio.playLedgeWind();
    lastState = "";
  } catch {
    showModal(
      `<div class="eyebrow">CAMERA SETUP</div><h2>Let’s get you connected.</h2><p>${el("camera-status").textContent}</p><button class="primary" id="camera-retry">Try camera again</button><button class="secondary" id="use-practice">Use practice controls</button>`,
    );
    el("camera-retry").onclick = () => {
      closeModal();
      void useCamera();
    };
    el("use-practice").onclick = () => {
      closeModal();
      camera.stop();
      enter("practice");
    };
  }
}
el("camera-start").onclick = () => void useCamera();
camera.onStatus = (message) => {
  el("camera-status").textContent = message;
};
camera.onLost = () => {
  if (review) return;
  const resumeWhenReady = mode === "camera" && sim.state === "playing";
  if (resumeWhenReady) recoverCamera("Camera tracking interrupted");
};
camera.onInput = (input) => {
  if (review) return;
  const now = performance.now();
  if (sim.route.rehearsal && sim.state === "playing" && hands.some(side => !input[side].quality))
    lastDrillTrackingGap = now;
  const protectedInput = inputProtection.accept(input, now);
  inputs = protectedInput.input;
  const activeDyno =
    sim.dynoCharge > 0.28 || sim.dynoReady || sim.flight > 0;
  const edgePause =
    !activeDyno && hands.some((side) => camera.frameEdge[side]);
  if ((protectedInput.pause || edgePause) && sim.state === "playing") {
    recoverCamera(
      edgePause ? "Hand near the image edge" : "Hand tracking interrupted",
    );
  }
};
camera.onObservation = () => {
  drawTracking();
  if (!calibrating) return;
  const o = camera.observation;
  if (!o) return;
  text(
    "calibration-status",
    `L: ${gripNames[camera.grips.left]} · R: ${gripNames[camera.grips.right]} · captured L ${calibrationCounts.left} / R ${calibrationCounts.right}`,
  );
  // Mouse movement and the preparation countdown never enter the sample set.
  if (
    calibrationCaptureStart === null ||
    !rawHandsReady(performance.now()) ||
    o.sequence <= lastCalibrationSequence
  )
    return;
  lastCalibrationSequence = o.sequence;
  for (const side of hands) {
    const d = camera.assigned[side];
    if (d)
      orientationSamples.push(orientationFeatures(d.points, o.width, o.height));
  }
  if (calibrationStep === 1 && o.pose[11] && o.pose[12]) {
    const span = dist(o.pose[11], o.pose[12]);
    camera.calibration.span = span;
    for (const side of hands) {
      const poseSide = camera.calibration.mirrorLabels
        ? side === "left"
          ? "right"
          : "left"
        : side;
      const d = camera.assigned[side],
        s = o.pose[poseSide === "left" ? 11 : 12];
      if (d && s)
        reachSamples.push(
          dist(
            { x: d.points[0].x, y: (d.points[0].y * o.height) / o.width },
            { x: s.x, y: (s.y * o.height) / o.width },
          ),
        );
    }
  }
  for (const side of hands) {
    const f = camera.currentFeatures[side];
    if (validFeatures(f)) {
      calibrationSamples.push(f);
      calibrationCounts[side]++;
    }
  }
};
function drawTracking() {
  const o = camera.observation,
    parent = camera.video.parentElement;
  if (!o || !parent) return;
  parent.style.setProperty("--video-aspect", `${o.width} / ${o.height}`);
  let overlay = parent.querySelector<HTMLCanvasElement>("canvas");
  if (!overlay) {
    overlay = document.createElement("canvas");
    overlay.className = "tracking-overlay";
    parent.append(overlay);
  }
  overlay.width = o.width;
  overlay.height = o.height;
  const c = overlay.getContext("2d")!;
  const point = (p: { x: number; y: number }) => ({
    x: (1 - p.x) * o.width,
    y: p.y * o.height,
  });
  if (
    mode === "camera" &&
    (recoveryGate.active || sim.state === "ready" || sim.state === "paused") &&
    !calibrating
  ) {
    c.strokeStyle = "#5be09bdd";
    c.lineWidth = Math.max(2, o.width / 320);
    c.setLineDash([12, 8]);
    c.strokeRect(
      o.width * (1 - returnGuide.right),
      o.height * returnGuide.top,
      o.width * (returnGuide.right - returnGuide.left),
      o.height * (returnGuide.bottom - returnGuide.top),
    );
    c.setLineDash([]);
    c.fillStyle = "#f4efe6";
    c.font = `600 ${Math.max(16, o.width / 50)}px sans-serif`;
    c.fillText("WRISTS INSIDE GUIDE", o.width * (1 - returnGuide.right) + 8, o.height * returnGuide.top + 20);
  }
  c.lineWidth = 3;
  for (const [a, b] of [
    [11, 12],
    [11, 13],
    [13, 15],
    [12, 14],
    [14, 16],
  ]) {
    if (o.pose[a] && o.pose[b]) {
      const A = point(o.pose[a]),
        B = point(o.pose[b]);
      c.strokeStyle = sim.dynoReady ? "#eb9c28cc" : "#5be09b99";
      c.beginPath();
      c.moveTo(A.x, A.y);
      c.lineTo(B.x, B.y);
      c.stroke();
    }
  }
  for (const side of hands) {
    const d = camera.assigned[side];
    if (!d) continue;
    c.strokeStyle = side === "left" ? "#4d8ef7" : "#f2a93b";
    for (const base of [1, 5, 9, 13, 17]) {
      c.beginPath();
      const p = point(d.points[0]);
      c.moveTo(p.x, p.y);
      for (let k = base; k <= base + 3; k++) {
        const q = point(d.points[k]);
        c.lineTo(q.x, q.y);
      }
      c.stroke();
    }
    const p = point(d.points[0]);
    c.fillStyle = c.strokeStyle;
    c.font = "bold 28px sans-serif";
    c.fillText(side === "left" ? "L" : "R", p.x + 12, p.y);
  }
  if (
    mode === "camera" &&
    sim.state === "playing" &&
    sim.dynoReady &&
    !calibrating
  ) {
    c.save();
    c.strokeStyle = "#eb9c28dd";
    c.lineWidth = Math.max(3, o.width / 180);
    c.strokeRect(2, 2, Math.max(0, o.width - 4), Math.max(0, o.height - 4));
    const fontSize = Math.max(15, Math.round(o.width / 34));
    c.font = `700 ${fontSize}px "BarlowCondensed", "Fredoka", sans-serif`;
    const callout = "DYNO READY — OPEN BOTH HANDS!";
    const padX = Math.round(fontSize * 0.85);
    const boxW = Math.min(o.width - 16, c.measureText(callout).width + padX * 2);
    const boxH = Math.round(fontSize * 1.75);
    const bx = (o.width - boxW) * 0.5;
    const by = Math.max(10, Math.round(o.height * 0.04));
    c.fillStyle = "rgba(24, 21, 18, 0.92)";
    c.strokeStyle = "#ffd175";
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(bx, by, boxW, boxH, boxH * 0.5);
    c.fill();
    c.stroke();
    c.fillStyle = "#ffd175";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(callout, o.width * 0.5, by + boxH * 0.52);
    c.restore();
  }
}
function calibrate() {
  if (mode !== "camera" || !camera.ready) {
    void useCamera();
    return;
  }
  calibrationStep = 0;
  reachSamples = [];
  showCalibration();
}
function showCalibration() {
  calibrating = true;
  clearCalibrationSamples();
  const step = calibrationSteps[calibrationStep];
  showModal(
    `<div class="eyebrow">YOUR MOVEMENT SPACE · ${calibrationStep + 1} / ${calibrationSteps.length}</div><h2>${step.name}</h2><p>${step.help}</p><div class="calibration-video"></div><div class="capture-prompt" role="status" aria-live="polite"><strong id="capture-countdown"></strong><p id="calibration-action-status">Click once, put the mouse down, then bring both hands into view. A 3-second countdown gives you time to pose.</p></div><p id="calibration-status" class="mono">Waiting for both hands…</p><button class="primary" id="capture-step">${calibrationStep === 0 ? "Confirm framing" : calibrationStep === 1 ? "Measure comfortable reach" : "Set up capture"} <span>→</span></button><p class="fine-print">Samples are recorded only after the countdown. Move the mouse freely before then. Video stays on this device.</p>`,
  );
  el("modal-content").querySelector(".calibration-video")!.append(camera.video);
  if (calibrationStep === 0) {
    const swap = document.createElement("button");
    swap.className = "secondary";
    swap.textContent = "L / R labels reversed? Swap hands";
    el("capture-step").before(swap);
    swap.onclick = () => {
      camera.calibration.mirrorLabels = !camera.calibration.mirrorLabels;
      camera.save();
    };
  }
  el("capture-step").onclick = () => {
    if (calibrationGate.active || calibrationCaptureStart !== null) {
      calibrationGate.cancel();
      calibrationCaptureStart = null;
      clearCalibrationSamples();
      text("capture-countdown", "");
      text(
        "calibration-action-status",
        "Capture canceled. Click to set it up again when you are ready.",
      );
      text("capture-step", "Set up capture");
      return;
    }
    clearCalibrationSamples();
    calibrationGate.arm(performance.now());
    text("capture-step", "Cancel capture");
    text(
      "calibration-action-status",
      "Capture armed. Put the mouse down and bring both hands into view.",
    );
  };
}
function clearCalibrationSamples() {
  calibrationSamples = [];
  orientationSamples = [];
  reachSamples = [];
  calibrationCounts = { left: 0, right: 0 };
  lastCalibrationSequence = -1;
}
function rawHandsReady(now: number) {
  const o = camera.observation;
  return (
    camera.ready &&
    !!o &&
    now - o.t <= camera.maxFrameAgeMs &&
    hands.every((side) => {
      const poseSide = camera.calibration.mirrorLabels
        ? side === "left"
          ? "right"
          : "left"
        : side;
      const shoulder = o.pose[poseSide === "left" ? 11 : 12];
      return (
        !!camera.assigned[side] &&
        !!shoulder &&
        (shoulder.visibility ?? 1) > 0.5 &&
        validFeatures(camera.currentFeatures[side])
      );
    })
  );
}
function finishCalibrationStep() {
  const step = calibrationSteps[calibrationStep];
  calibrationCaptureStart = null;
  try {
    if (!rawHandsReady(performance.now()))
      throw new Error(
        "Both hands need to be visible to finish. Click to set up another capture.",
      );
    if (
      calibrationStep > 0 &&
      hands.some((side) => calibrationCounts[side] < 8)
    )
      throw new Error(
        "Not enough fresh samples from each hand. Set up capture and hold both hands in frame.",
      );
    if (step.grip) camera.capture(step.grip, calibrationSamples);
    if (step.orientation) {
      if (orientationSamples.length < 8)
        throw new Error("Hold the orientation with both hands visible.");
      const mean = orientationSamples[0].map(
          (_, i) =>
            orientationSamples.reduce((s, f) => s + f[i], 0) /
            orientationSamples.length,
        ),
        l = Math.hypot(...mean) || 1;
      camera.calibration.orientations ??= {};
      camera.calibration.orientations[step.orientation] = mean.map(
        (x) => x / l,
      );
      camera.save();
    }
    if (calibrationStep === 1) {
      if (reachSamples.length < 8)
        throw new Error("Reach gently in a few directions before continuing.");
      reachSamples.sort((a, b) => a - b);
      camera.calibration.reach = clamp(
        reachSamples[Math.floor(reachSamples.length * 0.95)],
        0.12,
        0.8,
      );
      const observed = camera.observation;
      if (observed) {
        const reference =
          (camera.mapper.referencePixels.left +
            camera.mapper.referencePixels.right) /
          2;
        if (reference > 0)
          camera.calibration.motionGain = clamp(
            reference / observed.width / camera.calibration.reach,
            0.8,
            1.5,
          );
      }
      camera.save();
    }
    if (++calibrationStep < calibrationSteps.length) showCalibration();
    else {
      calibrating = false;
      closeModal();
      el("camera-preview").append(camera.video);
      camera.save();
      sim.pause(
        "Calibration saved. Click Begin climb once, then put the mouse down.",
      );
      lastState = "";
    }
  } catch (e) {
    calibrationGate.cancel();
    text("capture-countdown", "");
    text("calibration-action-status", (e as Error).message);
    text("capture-step", "Set up capture");
  }
}
function updateCalibration(now: number) {
  if (!calibrating) return;
  const ready = rawHandsReady(now);
  if (calibrationCaptureStart !== null) {
    if (!ready) {
      calibrationCaptureStart = null;
      clearCalibrationSamples();
      calibrationGate.arm(now);
      text("capture-countdown", "—");
      text(
        "calibration-action-status",
        "Hands left view. Return both hands; the countdown will restart before sampling again.",
      );
      return;
    }
    const duration = calibrationStep === 1 ? 4000 : 1500;
    const elapsed = now - calibrationCaptureStart;
    text("capture-countdown", "●");
    text(
      "calibration-action-status",
      calibrationStep === 1
        ? "Measuring now: move both hands gently around your comfortable reach."
        : "Capturing now: keep both hands steady in this shape.",
    );
    if (
      elapsed >= duration &&
      hands.every((side) => calibrationCounts[side] >= 8)
    )
      finishCalibrationStep();
    else if (elapsed > 6000) {
      calibrationCaptureStart = null;
      text("capture-countdown", "");
      text(
        "calibration-action-status",
        "Too few fresh camera frames. Check the camera, then set up capture again.",
      );
      text("capture-step", "Set up capture");
    }
    return;
  }
  if (!calibrationGate.active) return;
  const view = calibrationGate.update(
    now,
    camera.observation?.sequence ?? -1,
    ready,
  );
  text(
    "capture-countdown",
    view.phase === "countdown" ? String(view.seconds) : "—",
  );
  text(
    "calibration-action-status",
    view.phase === "countdown"
      ? `Capture in ${view.seconds}. Get into the pose now.`
      : !camera.ready
        ? "Waiting for the camera to be ready. Your capture is armed."
        : "Put the mouse down. Keep shoulders and both hands in view; unclear grip labels do not block calibration.",
  );
  if (view.phase === "complete") {
    if (calibrationStep === 0) finishCalibrationStep();
    else {
      clearCalibrationSamples();
      calibrationCaptureStart = now;
    }
  }
}
el("calibrate-button").onclick = calibrate;
el("prev-route").onclick = () => {
  experience = "";
  loadRoute((index - 1 + routes.length) % routes.length);
};
el("next-route").onclick = () => {
  if (onLedge) {
    continueOuting();
    return;
  }
  experience = "";
  loadRoute((index + 1) % routes.length);
};
el("retry").onclick = () => {
  retryRoute(index);
};
function retryRoute(i: number) {
  const repeatDrill = sim.route.rehearsal && (sim.state === "fallen" || sim.state === "finished");
  loadRoute(i);
  if (mode === "camera") {
    if (repeatDrill && sim.rig instanceof AnchorRig) {
      sim.start();
      recoverCamera("Return to LAUNCH");
    } else armCameraStart();
  } else if (repeatDrill) {
    sim.start();
    overlay();
  }
}
function armCameraStart() {
  if (sim.state !== "ready" && sim.state !== "paused") return;
  if (
    testIsPreparing(
      testRecorder.active,
      testRecorder.started,
      performance.now(),
    )
  )
    return;
  recoveryGate.cancel();
  startGate.arm(performance.now());
  camera.mapper.unlock();
  audio.unlock();
  overlay();
}
function recoverCamera(reason: string) {
  if (mode !== "camera" || isReview) return;
  if (sim.route.rehearsal && reason !== "Recenter hands")
    lastDrillTrackingGap = performance.now();
  sim.pause(reason);
  if (sim.state !== "paused") return;
  if (!(sim.rig instanceof AnchorRig)) {
    armCameraStart();
    return;
  }
  startGate.cancel();
  recoveryGate.arm(reason);
  // Keep the calibrated scale locked while the user relocates. Returning hands
  // are not new arm-length calibration samples and never enter the simulation.
  overlay();
}
function recenterClimb() {
  if (mode !== "camera" || review) return;
  if (sim.state === "playing" || sim.state === "paused") {
    recoverCamera("Recenter hands");
    return;
  }
  if (sim.state === "ready") armCameraStart();
}
function togglePause() {
  if (onLedge) return;
  if (sim.state === "playing") {
    cancelHandsFree();
    sim.pause();
  } else if (sim.state === "ready" || sim.state === "paused") {
    if (mode === "camera" && !isReview) {
      if (recoveryGate.active) {
        recoveryGate.cancel();
        overlay();
      } else if (startGate.active) {
        startGate.cancel();
        overlay();
      } else armCameraStart();
      return;
    }
    sim.start();
    audio.unlock();
  }
}
function cameraStartReadiness(now: number) {
  const fresh =
    camera.ready &&
    !!camera.observation &&
    now - camera.observation.t <= camera.maxFrameAgeMs;
  const checks = {} as Record<Hand, { ready: boolean; message: string }>;
  for (const side of hands) {
    const intent = camera.currentInput?.[side];
    const held = sim.contacts[side]?.hold;
    const required = held
      ? held.direction.y < -0.5
        ? "Undercling"
        : gripNames[held.kind]
      : "a clear grip";
    let message = "Ready";
    let ready = false;
    if (!camera.ready) message = "Waiting for camera";
    else if (!fresh) message = "Waiting for a fresh frame";
    else if (camera.frameEdge[side])
      message = "Move hand down or inward, away from the image edge";
    else if (!intent?.quality) message = camera.recognition[side].reason;
    else if (sim.rig instanceof AnchorRig && !camera.resetSafe[side])
      message = "Bring your hand into the guide, near your chest";
    else if (
      intent.grip === "unknown" ||
      intent.grip !== camera.recognition[side].candidate
    )
      message = "Hold your shape steady";
    else if (
      held &&
      (!camera.acceptsGrip(intent.grip, held.kind) ||
        ((sim.route.handoff || held.kind === "sloper") && intent.gripObserved === false) ||
        (held.direction.y < -0.5 && intent.orientation !== "down") ||
        (!sim.assisted &&
          Math.abs(held.direction.x) > 0.5 &&
          intent.orientation !== "side"))
    )
      message = `Show ${held.kind === "sloper" ? holdAction(held, sim.assisted, sim.curvedSloper) : required}${held.direction.y < -0.5 ? " · palm up" : ""}`;
    else {
      ready = true;
      message = `Ready · ${held ? required : gripNames[intent.grip]}`;
    }
    checks[side] = { ready, message };
  }
  return { checks, ready: hands.every((side) => checks[side].ready) };
}
function renderCameraStart(now: number) {
  if (!el("start-heading")) return;
  if (recoveryGate.active) {
    const { checks } = cameraStartReadiness(now);
    text("start-heading", "Bring your hands back comfortably.");
    text(
      "start-instruction",
      "Your climb is frozen. Lower both hands into the guide, match your held grips and settle briefly. Resume is automatic; no clicking.",
    );
    text(
      "start-countdown",
      recoveryGate.progress > 0
        ? `${Math.round(recoveryGate.progress * 100)}%`
        : "↘",
    );
    text("resume", "Stay paused");
    el<HTMLButtonElement>("resume").disabled = false;
    for (const side of hands) {
      const safe = camera.resetSafe[side],
        settled = camera.positionSpeed[side] < 0.35;
      text(
        `start-${side}`,
        `${side === "left" ? "Left" : "Right"}: ${!safe ? "Return into the guide" : !checks[side].ready ? checks[side].message : !settled ? "Settle your hand" : "Ready"}`,
      );
      el(`start-${side}`).dataset.ready = String(
        safe && settled && checks[side].ready,
      );
    }
    el("start-camera-settings").classList.toggle("hidden", camera.ready);
    return;
  }
  const preparing = testIsPreparing(
    testRecorder.active,
    testRecorder.started,
    now,
  );
  el<HTMLButtonElement>("resume").disabled = preparing;
  const { checks } = cameraStartReadiness(now);
  const armed = startGate.active;
  text(
    "start-heading",
    preparing
      ? "Camera check. Climb starts automatically."
      : armed
        ? startGate.view.phase === "countdown"
          ? "Starting your climb…"
          : "Start armed. Hands back in view."
        : sim.state === "ready"
          ? "Ready when you are."
          : "A moment to reset.",
  );
  text(
    "start-instruction",
    preparing
      ? "Follow the recording banner. The avatar waits safely until the grip check ends."
      : armed
        ? "Relax both hands comfortably in view and match your held grips. We will center this pose, then start after 3 seconds. You can recenter again at any time."
        : `${sim.pauseReason ? sim.pauseReason + ". " : ""}Click once to arm ${sim.state === "ready" ? "the start" : "resume"}, then put the mouse down. You do not need both hands in view while clicking.`,
  );
  text(
    "start-countdown",
    preparing
      ? ""
      : armed
        ? startGate.view.phase === "countdown"
          ? String(startGate.view.seconds)
          : "—"
        : "",
  );
  text(
    "resume",
    preparing
      ? "Grip check in progress…"
      : armed
        ? "Cancel start"
        : sim.state === "ready"
          ? "Begin climb →"
          : "Resume climb →",
  );
  for (const side of hands) {
    text(
      `start-${side}`,
      `${side === "left" ? "Left" : "Right"}: ${checks[side].message}`,
    );
    el(`start-${side}`).dataset.ready = String(checks[side].ready);
  }
  el("start-camera-settings").classList.toggle("hidden", camera.ready);
}
function canGestureRetry() {
  return mode === "camera" && camera.ready &&
    (sim.state === "fallen" || (sim.route.rehearsal && sim.state === "finished")) &&
    !isReview && !lab && !testRecorder.active && !document.hidden &&
    document.hasFocus() && !el<HTMLDialogElement>("modal").open;
}
function freshJugPair(now: number) {
  const observed = camera.observation;
  return !!observed && now - observed.t <= camera.maxFrameAgeMs &&
    hands.every(side => camera.currentInput?.[side].quality && camera.resetSafe[side] &&
      camera.grips[side] === "jug" && camera.recognition[side].candidate === "jug");
}
function updateGestureRetry(now: number) {
  const prompt = document.getElementById("retry-gesture");
  if (!prompt) return;
  const enabled = canGestureRetry();
  prompt.hidden = !enabled;
  if (!enabled) {
    retryGate.cancel();
    return;
  }
  if (sim.route.rehearsal && sim.state === "finished" && !drillRested) {
    drillRested = handsAreDownOrOpen(now);
    if (!drillRested) return;
  }
  if (!retryGate.active) retryGate.arm("Retry");
  if (retryGate.update(now, camera.observation?.sequence ?? -1, freshJugPair(now))) {
    retryRoute(index);
    return;
  }
  prompt.style.setProperty("--retry-progress", Math.round(retryGate.progress * 100) + "%");
}
function updateCameraStart(now: number) {
  if (
    onLedge || mode !== "camera" ||
    isReview ||
    el<HTMLDialogElement>("modal").open ||
    (sim.state !== "ready" && sim.state !== "paused")
  )
    return;
  if (recoveryGate.active) {
    const ready =
      cameraStartReadiness(now).ready &&
      hands.every(
        (side) => camera.resetSafe[side] && camera.positionSpeed[side] < 0.35,
      );
    if (recoveryGate.update(now, camera.observation?.sequence ?? -1, ready)) {
      recoveryGate.cancel();
      centerAndResume(now);
      return;
    }
    renderCameraStart(now);
    return;
  }
  if (startGate.active) {
    if (testIsPreparing(testRecorder.active, testRecorder.started, now)) {
      startGate.cancel();
      renderCameraStart(now);
      return;
    }
    const view = startGate.update(
      now,
      camera.observation?.sequence ?? -1,
      cameraStartReadiness(now).ready,
    );
    if (view.phase === "complete") {
      centerAndResume(now);
      return;
    }
  }
  renderCameraStart(now);
}
function centerAndResume(now: number) {
  const anchors = {
    left: sub(sim.rig.hand("left"), sim.rig.shoulder("left")),
    right: sub(sim.rig.hand("right"), sim.rig.shoulder("right")),
  };
  camera.recenter(
    anchors,
    {
      left: sim.rig.pose("left", true),
      right: sim.rig.pose("right", true),
    },
    { left: !!sim.contacts.left, right: !!sim.contacts.right },
  );
  if (sim.rig instanceof AnchorRig) sim.rig.rebase();
  inputs = structuredClone(camera.currentInput!);
  for (const side of hands)
    if (!inputs[side].arm)
      inputs[side].target = {
        ...(camera.currentInput?.[side]?.target ?? anchors[side]),
      };
  inputProtection.reset();
  inputProtection.accept(inputs, now);
  sim.setInput(inputs);
  accumulator = 0;
  sim.start();
  lastState = "";
  overlay();
}
el("pause").onclick = togglePause;
document.querySelectorAll<HTMLButtonElement>("[data-hand]").forEach(
  (b) =>
    (b.onclick = () => {
      selected = b.dataset.hand as Hand;
      updateSelection();
    }),
);
function chooseGrip(g: Grip) {
  grip = g;
  inputs[selected].grip = g;
  inputs[selected].ready = true;
  updateSelection();
}
function updateSelection() {
  document
    .querySelectorAll<HTMLElement>("[data-hand]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.hand === selected)),
    );
  document
    .querySelectorAll<HTMLElement>("[data-grip]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.grip === grip)),
    );
  if (document.getElementById("orientation"))
    orientationButton.textContent = `Palm: ${inputs[selected].orientation === "down" ? "scoop" : inputs[selected].orientation === "side" ? "sidepull" : "upright"} · O to turn`;
  document
    .querySelectorAll("[data-hand]")
    .forEach((b) =>
      b.classList.toggle(
        "selected",
        (b as HTMLElement).dataset.hand === selected,
      ),
    );
  document
    .querySelectorAll("[data-grip]")
    .forEach((b) =>
      b.classList.toggle("active", (b as HTMLElement).dataset.grip === grip),
    );
}
document
  .querySelectorAll<HTMLButtonElement>("[data-grip]")
  .forEach((b) => (b.onclick = () => chooseGrip(b.dataset.grip as Grip)));
function release(side: Hand) {
  inputs[side].grip = "release";
  inputs[side].ready = false;
}
function armBothHands() {
  inputs.left.grip = grip;
  inputs.left.ready = true;
  inputs.right.grip = grip;
  inputs.right.ready = true;
}
function releaseBoth() {
  if (mode !== "practice" || review) return;
  dragging = false;
  release("left");
  release("right");
  if (sim.state === "ready") sim.start();
  audio.unlock();
}
el("release-hand").onclick = () => release(selected);
el("release-both").onclick = releaseBoth;
canvas.addEventListener("pointerdown", (e) => {
  if (mode !== "practice" || review || el<HTMLDialogElement>("modal").open)
    return;
  const r = canvas.getBoundingClientRect(),
    p = v(e.clientX - r.left, e.clientY - r.top),
    world = renderer.toWorld(p);
  pointer = world;
  pointerActive = true;
  if (
    sim.state === "playing" &&
    !sim.contacts.left &&
    !sim.contacts.right
  ) {
    dragging = false;
    armBothHands();
    return;
  }
  selected =
    dist(world, sim.rig.hand("left")) < dist(world, sim.rig.hand("right"))
      ? "left"
      : "right";
  dragging = true;
  release(selected);
  canvas.setPointerCapture(e.pointerId);
  updateSelection();
  if (sim.state === "ready") sim.start();
});
canvas.addEventListener("pointermove", (e) => {
  if (mode !== "practice" || review) return;
  const r = canvas.getBoundingClientRect();
  pointer = renderer.toWorld(v(e.clientX - r.left, e.clientY - r.top));
  pointerActive = true;
});
canvas.addEventListener("pointerup", () => {
  if (
    mode === "practice" &&
    !review &&
    sim.state === "playing" &&
    !sim.contacts.left &&
    !sim.contacts.right
  ) {
    dragging = false;
    armBothHands();
    return;
  }
  if (dragging) {
    dragging = false;
    inputs[selected].grip = grip;
    inputs[selected].ready = true;
  }
});
canvas.addEventListener("pointercancel", () => {
  dragging = false;
  sim.pause("Input interrupted");
});
window.addEventListener("keydown", (e) => {
  if (
    el<HTMLDialogElement>("modal").open ||
    mode === "intro" ||
    (e.target as HTMLElement)?.tagName === "SELECT"
  )
    return;
  if (e.code === "Escape") {
    cancelHandsFree();
    sim.pause();
    overlay();
    return;
  }
  if (e.code === "KeyC" && mode === "camera" && !e.repeat) {
    e.preventDefault();
    recenterClimb();
    return;
  }
  if (mode === "practice" && !review && e.code === "KeyV" && !e.repeat) {
    e.preventDefault();
    releaseBoth();
    return;
  }
  if (mode === "practice" && !review && e.code === "KeyG" && !e.repeat) {
    e.preventDefault();
    armBothHands();
    return;
  }
  if ((e.target as HTMLElement)?.closest("button,input,select,a,dialog"))
    return;
  if (
    mode === "practice" &&
    ["Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
      e.code,
    )
  )
    e.preventDefault();
  if (e.code === "KeyR" && !e.repeat) retryRoute(index);
  if (e.code === "KeyP" && !e.repeat) togglePause();
  if (mode !== "practice" || review) return;
  if (e.code === "KeyX" && !e.repeat) {
    selected = selected === "left" ? "right" : "left";
    updateSelection();
  }
  if (e.code === "KeyQ") release("left");
  if (e.code === "KeyE") release("right");
  if (e.code === "KeyO" && !e.repeat) turnPalm();
  if (e.code === "Space" || e.code === "KeyW" || e.code === "ArrowUp")
    pull = true;
  if (
    e.code.startsWith("Shift") ||
    e.code === "KeyS" ||
    e.code === "ArrowDown"
  )
    extend = true;
  if (e.code === "KeyA" || e.code === "ArrowLeft") swayLeft = true;
  if (e.code === "KeyD" || e.code === "ArrowRight") swayRight = true;
  const g = Number(e.key);
  if (g >= 1 && g <= 3)
    chooseGrip((["jug", "crimp", "pinch"] as Grip[])[g - 1]);
});
window.addEventListener("keyup", (e) => {
  if (e.code === "Space" || e.code === "KeyW" || e.code === "ArrowUp")
    pull = false;
  if (
    e.code.startsWith("Shift") ||
    e.code === "KeyS" ||
    e.code === "ArrowDown"
  )
    extend = false;
  if (e.code === "KeyA" || e.code === "ArrowLeft") swayLeft = false;
  if (e.code === "KeyD" || e.code === "ArrowRight") swayRight = false;
});
window.addEventListener("blur", () => {
  cancelHandsFree();
  text(
    "calibration-action-status",
    "Capture canceled because the window lost focus. Click to set it up again.",
  );
  text("capture-step", "Set up capture");
  text("capture-countdown", "");
  pull = extend = swayLeft = swayRight = dragging = false;
  if (mode !== "intro") sim.pause("Window inactive");
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (testRecorder.active) void testRecorder.stop("Tab hidden");
    cancelHandsFree();
    text(
      "calibration-action-status",
      "Capture canceled because the tab was hidden. Click to set it up again.",
    );
    text("capture-step", "Set up capture");
    text("capture-countdown", "");
    if (mode !== "intro") sim.pause("Tab hidden");
  }
});
document.querySelector(".wordmark")!.addEventListener("click", (e) => {
  e.preventDefault();
  if (testRecorder.active) void testRecorder.stop("Returned home");
  camera.stop();
  closeModal();
  leaveLedge();
  mode = "intro";
  document.body.classList.remove("playing", "camera-play");
  el("intro").classList.remove("hidden");
  el("play-panel").classList.add("hidden");
  el("game-overlay").classList.add("hidden");
  experience = "";
  index = deepLinkRoute ?? 0;
  restoreIntroHeading();
  renderExperienceLinks();
  renderFrontBoulderGrid();
  setIntroStaticPose(index);
  if (!save.reduced) void previewIntroRoute(index);
});
function routeMenu() {
  showModal(
    `<div class="eyebrow">BOULDERING TOPO · B1 TO B6</div><h2>Pick any boulder.</h2><p>Choose any problem. Complete its marked move, then match TOP with both hands.</p><div class="route-grid">${routes
      .map((r, i) => {
        const stdKey = `${mode}:${routeRecordId(r)}`,
          astKey = `${mode}:assisted:${routeRecordId(r)}`,
          stdCleared = save.cleared.includes(stdKey),
          astCleared = save.cleared.includes(astKey),
          anyInfo = routeSaveSummary(r),
          clearedHere = stdCleared || astCleared || anyInfo.anyCleared,
          bestTime = save.best[stdKey] ?? save.best[astKey] ?? anyInfo.bestTime;
        const chapter = r.sector === "freerider" && routes[i-1]?.sector !== r.sector
          ? '<div class="fr-chapter"><span>Yosemite · El Capitan</span><strong>Freerider</strong></div>' : "";
        return `${chapter}<button class="route-card" data-route="${i}"><span>${String(i + 1).padStart(2, "0")} <em class="boulder-grade">${r.difficulty}</em> <i>${clearedHere ? "✓" : i === index ? "●" : "↗"}</i></span><strong>${r.name}</strong><small>${holdDotsHtml(r.holds)} <span>${r.subtitle.split("·")[1]?.trim() ?? r.difficulty}${!stdCleared && astCleared ? " · assisted" : ""}${bestTime ? " · " + bestTime.toFixed(1) + "s" : ""}</span></small></button>`;
      })
      .join("")}</div>`,
  );
  document.querySelectorAll<HTMLButtonElement>("[data-route]").forEach(
    (b) =>
      (b.onclick = () => {
        experience = "";
        loadRoute(Number(b.dataset.route));
        closeModal();
      }),
  );
}
el("routes-button").onclick = routeMenu;
const drillButton = document.createElement("button");
drillButton.type = "button";
drillButton.id = "rehearse-dyno";
drillButton.hidden = true;
drillButton.onclick = () => {
  experience = experience === "rehearsal" ? "" : "rehearsal";
  retryRoute(ricochetIndex);
};
document.querySelector(".session-tools")!.append(drillButton);
const betaButton = document.createElement("button");
const orientationButton = document.createElement("button");
orientationButton.id = "orientation";
orientationButton.className = "release-button";
orientationButton.textContent = "Palm: upright · O to turn";
el("release-both").after(orientationButton);
function turnPalm() {
  const list = ["up", "down", "side"] as const;
  inputs[selected].orientation =
    list[(list.indexOf(inputs[selected].orientation) + 1) % 3];
  orientationButton.textContent = `Palm: ${inputs[selected].orientation === "down" ? "scoop" : inputs[selected].orientation === "side" ? "sidepull" : "upright"} · O to turn`;
}
orientationButton.onclick = turnPalm;
betaButton.textContent = "Watch beta";
betaButton.id = "watch-beta";
document.querySelector(".session-tools")!.prepend(betaButton);
betaButton.onclick = async () => {
  if (onLedge || sim.route.rehearsal) return;
  cancelHandsFree();
  sim.pause();
  try {
    const response = await fetch(
      `${import.meta.env.BASE_URL}solutions/${routes[index].id}.json`,
    );
    if (!response.ok) throw new Error("Demo is unavailable in this build.");
    const recorded = validateReplay(await response.json());
    playReplay(recorded);
  } catch (e) {
    el("camera-status").textContent = (e as Error).message;
  }
};
function playReplay(recorded: Replay) {
  cancelHandsFree();
  const i = routes.findIndex((r) => r.id === recorded.route);
  if (i < 0) throw new Error("Unknown replay route");
  index = i;
  replay = recorded;
  sim = new Simulation(routes[i], "review", recorded.controller ?? "motors");
  sim.curvedSloper = !!recorded.curvedSloper;
  sim.start();
  lab = false;
  review = isReview = true;
  replayIndex = 0;
  lastSeen = 0;
  lastState = "";
  renderer.reset();
  resetDynoFocusState();
  audio.reset();
  accumulator = 0;
  hitStopRemaining = 0;
  updateLabels();
}
function settings() {
  showModal(
    `<div class="eyebrow">MAKE IT YOURS</div><h2>A comfortable reach.</h2><div class="setting-row"><span>Sound effects</span><button id="sound-toggle">${save.muted ? "Off" : "On"}</button></div><div class="setting-row"><span>Reduced decorative motion</span><button id="motion-toggle">${save.reduced ? "On" : "Off"}</button></div><div class="setting-row"><span>Assisted climb (aim + grip forgiveness)</span><button id="assisted-toggle">${save.assisted ? "On" : "Off"}</button></div><div class="setting-row"><span>Dyno focus slow-mo</span><button id="dyno-slowmo-toggle">${save.dynoSlowMo !== false ? "On" : "Off"}</button></div><div class="setting-row"><label for="practice-physics">Practice physics</label><select id="practice-physics"><option value="motors">Joint motors · classic</option><option value="anchors">Hand anchors · swing</option></select></div><div class="setting-row"><label for="provider">Camera provider</label><select id="provider"><option value="paired">Pose + hands</option><option value="holistic">Holistic</option></select></div><div class="setting-row"><label for="device">Camera</label><select id="device"><option value="">System default</option></select></div><button class="secondary" id="restart-camera">Apply camera settings ↗</button><button class="secondary" id="practice-mode">Practice controls →</button><button class="secondary" id="download-replay">Save semantic replay ↓</button><p class="fine-print">Camera processing stays local. GPU acceleration falls back to CPU when unavailable. Replays contain controls, never camera video. Changing climbing controls restarts the route.</p>`,
  );
  const catchRow = document.createElement("div");
  catchRow.className = "setting-row";
  catchRow.innerHTML = '<span>Catch cues</span><button id="catch-cues-toggle" type="button"></button>';
  el("motion-toggle").parentElement!.after(catchRow);
  const catchToggle = el<HTMLButtonElement>("catch-cues-toggle");
  catchToggle.setAttribute("aria-label", "Catch cues");
  const updateCatchToggle = () => {
    catchToggle.textContent = renderer.catchCues ? "On" : "Off";
    catchToggle.setAttribute("aria-pressed", String(renderer.catchCues));
  };
  updateCatchToggle();
  catchToggle.onclick = () => {
    renderer.catchCues = audio.catchCues = save.catchCues = !renderer.catchCues;
    updateCatchToggle();
    persist();
  };
  const practicePhysics = el<HTMLSelectElement>("practice-physics");
  practicePhysics.value = save.practiceAnchors ? "anchors" : "motors";
  practicePhysics.onchange = () => {
    save.practiceAnchors = practicePhysics.value === "anchors";
    persist();
    if (mode === "practice") loadRoute(index);
  };
  el("assisted-toggle").onclick = () => {
    save.assisted = !save.assisted;
    camera.calibration.assistedGrips = !!save.assisted;
    camera.save();
    if (mode === "camera" || mode === "practice") {
      sim.assisted = !!save.assisted;
    }
    persist();
    el("assisted-toggle").textContent = save.assisted ? "On" : "Off";
    updateLabels();
  };

  el("dyno-slowmo-toggle").onclick = () => {
    save.dynoSlowMo = save.dynoSlowMo === false ? true : false;
    if (save.dynoSlowMo === false) {
      dynoFocusRemaining = 0;
      currentTimeScale = 1;
      renderer.dynoFocus = 0;
    }
    persist();
    el("dyno-slowmo-toggle").textContent =
      save.dynoSlowMo !== false ? "On" : "Off";
  };
  const reachRow = document.createElement("div");
  reachRow.className = "setting-row";
  reachRow.innerHTML = `<label for="motion-gain">Comfortable movement range</label><select id="motion-gain"><option value="1.5">Wide movements</option><option value="2.1">Compact · recommended</option><option value="2.4">Small movements</option><option value="2.8">Very small movements</option></select>`;
  el("restart-camera").before(reachRow);
  const armRow = document.createElement("div");
  armRow.className = "setting-row";
  armRow.innerHTML = `<label for="arm-mode">Climbing controls</label><select id="arm-mode"><option value="anchors">Hand anchors · recommended</option><option value="mirror">Joint motors · previous experiment</option><option value="reach">Wrist reach · previous experiment</option></select>`;
  reachRow.before(armRow);
  const armSelect = el<HTMLSelectElement>("arm-mode");
  armSelect.value = camera.calibration.armMode ?? "anchors";
  const mirrorGainRow = document.createElement("div");
  mirrorGainRow.className = "setting-row";
  mirrorGainRow.innerHTML = `<label for="arm-gain">Mirrored movement range</label><select id="arm-gain"><option value="1.2">Wide movements</option><option value="1.8">Compact · recommended</option><option value="2.2">Small movements</option></select>`;
  armRow.after(mirrorGainRow);
  const armGain = el<HTMLSelectElement>("arm-gain");
  armGain.value = String(camera.calibration.armGain ?? 1.8);
  const showArmSettings = () => {
    reachRow.classList.toggle("hidden", armSelect.value === "mirror");
    mirrorGainRow.classList.toggle("hidden", armSelect.value !== "mirror");
  };
  showArmSettings();
  armSelect.onchange = () => {
    camera.calibration.armMode = armSelect.value as
      | "anchors"
      | "mirror"
      | "reach";
    camera.save();
    loadRoute(index);
    showArmSettings();
  };
  armGain.onchange = () => {
    camera.calibration.armGain = Number(armGain.value);
    camera.save();
  };
  const gainSelect = el<HTMLSelectElement>("motion-gain");
  const currentGain = camera.calibration.comfortGain ?? 2.1;
  const closestGain = [1.5, 2.1, 2.4, 2.8].sort(
    (a, b) => Math.abs(a - currentGain) - Math.abs(b - currentGain),
  )[0];
  gainSelect.value = String(closestGain);
  gainSelect.onchange = () => {
    camera.calibration.comfortGain = Number(gainSelect.value);
    camera.save();
  };
  const gripRow = document.createElement("div");
  gripRow.className = "setting-row";
  const savedShapes = Object.keys(camera.calibration.prototypes).length;
  gripRow.innerHTML = `<label for="grip-tuning">Grip recognition</label><select id="grip-tuning"><option value="automatic">Automatic shapes</option><option value="personal">My saved shapes (${savedShapes})</option></select>`;
  reachRow.after(gripRow);
  const gripSelect = el<HTMLSelectElement>("grip-tuning");
  gripSelect.value =
    camera.calibration.usePersonalGrips === false || !savedShapes
      ? "automatic"
      : "personal";
  gripSelect.onchange = () => {
    camera.calibration.usePersonalGrips = gripSelect.value === "personal";
    camera.save();
    camera.resetFilters();
  };
  el<HTMLSelectElement>("provider").value = camera.provider;
  void navigator.mediaDevices
    ?.enumerateDevices()
    .then((devices) => {
      const select = el<HTMLSelectElement>("device");
      for (const d of devices.filter((d) => d.kind === "videoinput")) {
        const opt = document.createElement("option");
        opt.value = d.deviceId;
        opt.textContent = d.label || `Camera ${select.length}`;
        select.append(opt);
      }
    })
    .catch(() => {});
  el("sound-toggle").onclick = () => {
    save.muted = !save.muted;
    audio.muted = save.muted;
    if (audio.muted) audio.stopLedgeWind();
    persist();
    el("sound-toggle").textContent = save.muted ? "Off" : "On";
    audio.unlock();
  };
  el("motion-toggle").onclick = () => {
    save.reduced = !save.reduced;
    renderer.reduced = save.reduced;
    persist();
    el("motion-toggle").textContent = save.reduced ? "On" : "Off";
  };
  el("practice-mode").onclick = () => {
    camera.stop();
    closeModal();
    enter("practice");
  };
  el("restart-camera").onclick = () => {
    const provider = el<HTMLSelectElement>("provider").value,
      device = el<HTMLSelectElement>("device").value;
    closeModal();
    enter("camera");
    el("camera-preview").append(camera.video);
    void camera
      .start(provider, device)
      .then(() => {
        lastState = "";
      })
      .catch(() => {});
  };
  el("download-replay").onclick = () => download(sim.replay());
}
el("settings-button").onclick = settings;
const recenterButton = document.createElement("button");
recenterButton.id = "recenter-hands";
recenterButton.className = "secondary record-test-button";
recenterButton.textContent = "Recenter hands · C";
recenterButton.onclick = recenterClimb;
el("camera-status").before(recenterButton);
const motionFeedback = document.createElement("div");
motionFeedback.className = "motion-feedback hidden";
motionFeedback.innerHTML =
  '<span id="motion-label">HAND ANCHORS</span><i class="dyno-source-tag" id="dyno-source-tag"></i><strong id="motion-speed">0.0 m/s</strong><div class="meter"><i id="motion-energy"></i></div><p id="motion-cue">Sweep your arms to build a swing.</p>';
el("camera-status").before(motionFeedback);
let shownVelocity = { x: 0, y: 0 };
let motionTick = -1;
const recordButton = document.createElement("button");
recordButton.id = "record-test";
recordButton.className = "secondary record-test-button";
recordButton.textContent = "Record a local play test";
el("camera-status").before(recordButton);
const recordingBanner = document.createElement("div");
recordingBanner.id = "recording-banner";
recordingBanner.className = "recording-banner hidden";
recordingBanner.innerHTML =
  '<div><strong id="recording-clock">● RECORDING</strong><p id="recording-prompt"></p></div><button id="stop-recording">Stop & save</button>';
document.body.append(recordingBanner);
el("stop-recording").onclick = () => void testRecorder.stop();
recordButton.onclick = () => {
  showModal(
    '<div class="eyebrow">LOCAL CAMERA + GAMEPLAY TEST</div><h2>Record a 60-second burn.</h2><p>Record a 60-second split-screen video of your webcam and the wall, plus synchronized tracking diagnostics. Game sound is included; your microphone is not recorded.</p><label for="test-scenario">Test to record</label><select id="test-scenario"><option value="reach">Warmup Buckets · reach and 3 grips</option><option value="cross">Cross-Body · crossed arms</option><option value="dyno">Launchpad · two-hand dyno</option></select><p>The first 15 seconds give you time to get into frame and try the motions. The climb then arms automatically. Recording stops and saves after 60 seconds, or use Stop &amp; save sooner.</p><p class="fine-print">Saved only on this computer in crux-motion/personal-recordings. Nothing is sent to an external service.</p><button class="primary" id="start-test-recording">Start recording test →</button>',
  );
  const swingOption = document.createElement("option");
  swingOption.value = "swing";
  swingOption.textContent = "Hand anchors · swing and momentum";
  el<HTMLSelectElement>("test-scenario").prepend(swingOption);
  const centeringOption = document.createElement("option");
  centeringOption.value = "centering";
  centeringOption.textContent = "Centering · follow and reset";
  el<HTMLSelectElement>("test-scenario").prepend(centeringOption);
  const scenarios = el<HTMLSelectElement>("test-scenario");
  scenarios.add(new Option("Switchback · hand swap and deadpoint", "handoff"));
  scenarios.add(new Option("Granite Lip · Sloper balance", "sloper"));
  scenarios.value = index === switchbackIndex ? "handoff" : index === sloperIndex ? "sloper" : "centering";
  el("start-test-recording").onclick = () => {
    const scenario = el<HTMLSelectElement>("test-scenario")
      .value as TestScenario;
    closeModal();
    void beginRecordedTest(scenario);
  };
};
async function beginRecordedTest(scenario: TestScenario) {
  try {
    if (!camera.ready) await useCamera();
    if (!camera.ready)
      throw new Error("Connect your camera before recording the test.");
    mode = "camera";
    if (scenario === "swing" || scenario === "centering") {
      camera.calibration.armMode = "anchors";
      camera.save();
    }
    experience = "";
    const route = scenario === "handoff" ? switchbackIndex : scenario === "sloper" ? sloperIndex
      : scenario === "cross" ? 5 : scenario === "dyno" ? 6 : 0;
    loadRoute(route);
    if (reviewVideoUrl) {
      URL.revokeObjectURL(reviewVideoUrl);
      reviewVideoUrl = "";
    }
    const build = await fetch(`${import.meta.env.BASE_URL}build-info.json`)
      .then((r) => r.json())
      .catch(() => null);
    let sound: MediaStream | undefined;
    try {
      sound = audio.recordingStream();
    } catch {}
    recordedSim = null;
    recordedEvent = 0;
    testStartQueued = false;
    testRecorder.start(
      scenario,
      {
        build,
        provider: camera.provider,
        delegate: camera.delegate,
        calibration: structuredClone(camera.calibration),
        camera: camera.stream?.getVideoTracks()[0]?.getSettings(),
        browser: navigator.userAgent,
        baselineFps: camera.fps,
        baselineInferenceMs: camera.inferenceMs,
        microphone: false,
      },
      sound,
    );
  } catch (e) {
    showModal(
      '<div class="eyebrow">RECORDING SETUP</div><h2>Recording could not start.</h2><p id="recording-error"></p>',
    );
    text("recording-error", e instanceof Error ? e.message : String(e));
  }
}
testRecorder.onChange = () => {
  recordingBanner.classList.toggle(
    "hidden",
    !testRecorder.active && !testRecorder.saving,
  );
  el<HTMLButtonElement>("stop-recording").disabled = testRecorder.saving;
  recordButton.disabled = testRecorder.active || testRecorder.saving;
  if (testRecorder.saving) {
    const localSave = isLocalRecordingServer();
    text(
      "recording-clock",
      localSave ? "Saving locally…" : "Processing locally…",
    );
    text(
      "recording-prompt",
      localSave
        ? "Keep this tab open while the video and diagnostics are saved."
        : "Keep this tab open while the video and diagnostics are prepared.",
    );
  }
};
testRecorder.onFinished = (result) => {
  sim.pause("Recorded test ended");
  reviewVideoUrl = URL.createObjectURL(result.video);
  showModal(
    '<div class="eyebrow">RECORDED PLAY TEST</div><h2>Now we can inspect it.</h2><video id="test-review-video" class="test-review-video" controls playsinline></video><p id="test-save-location"></p><p id="test-summary"></p><div id="test-findings"></div><p class="fine-print">Flags are observations to review in the video, not confirmed diagnoses.</p><button class="secondary" id="download-test-video">Download video</button><button class="secondary" id="download-test-data">Download diagnostics</button><button class="primary" id="repeat-recorded-test">Record another test →</button>',
  );
  el<HTMLVideoElement>("test-review-video").src = reviewVideoUrl;
  const isLocalServer = isLocalRecordingServer();
  text(
    "test-save-location",
    result.saved
      ? `Saved locally: ${result.saved}`
      : isLocalServer
        ? "Automatic save was unavailable. Use the download buttons to keep both files."
        : "Processed locally in your browser. Use the download buttons below to save the video and diagnostics.",
  );
  text(
    "test-summary",
    `${result.analysis.duration.toFixed(1)} seconds · ${result.analysis.catches} catches · ${result.analysis.slips} slips · camera frame age p95 ${Math.round(result.analysis.frameAgeP95)} ms`,
  );
  for (const finding of result.analysis.findings) {
    const p = document.createElement("p");
    p.textContent = `${finding.firstTime.toFixed(1)}s · ${finding.title} (${finding.seconds}s total). ${finding.detail}`;
    el("test-findings").append(p);
  }
  if (!result.analysis.findings.length)
    text(
      "test-findings",
      "No threshold-based issue flags. We still need to review the visible movement.",
    );
  el("download-test-video").onclick = () =>
    downloadBlob(result.video, "crux-motion-camera-gameplay.webm");
  el("download-test-data").onclick = () =>
    downloadBlob(
      new Blob([JSON.stringify(result.data)], { type: "application/json" }),
      "crux-motion-diagnostics.json",
    );
  el("repeat-recorded-test").onclick = () => {
    closeModal();
    void beginRecordedTest(testRecorder.scenario);
  };
};
function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const rounded = (n: number) =>
  Number.isFinite(n) ? Math.round(n * 100000) / 100000 : 0;
const point = (p: { x: number; y: number }) => ({
  x: rounded(p.x),
  y: rounded(p.y),
});
const landmarks = (
  p: { x: number; y: number; z?: number; visibility?: number }[],
) => p.map((a) => [a.x, a.y, a.z ?? 0, a.visibility ?? 1].map(rounded));
function recordingFrame(now: number): TestFrame {
  if (recordedSim !== sim) {
    recordedSim = sim;
    recordedEvent = 0;
  }
  const next = sim.nextHold;
  const frameAge = camera.observation ? now - camera.observation.t : 99999;
  const handData = {} as Record<Hand, TestHand>;
  for (const side of hands) {
    const intent = inputs[side],
      h = sim.rig.hand(side),
      s = sim.rig.shoulder(side),
      aim = sim.rig.aim(side, inputs),
      r = camera.recognition[side];
    const poseSide = camera.calibration.mirrorLabels
      ? side === "left"
        ? "right"
        : "left"
      : side;
    const poseS = camera.observation?.pose[poseSide === "left" ? 11 : 12],
      wrist =
        camera.assigned[side]?.points[0] ??
        camera.observation?.pose[poseSide === "left" ? 15 : 16];
    const reference = camera.mapper.referencePixels[poseSide];
    const patch = next ? holdPatch(next, side) : null;
    const raw =
      poseS && wrist && camera.observation && reference
        ? Math.hypot(
            (wrist.x - poseS.x) * camera.observation.width,
            (wrist.y - poseS.y) * camera.observation.height,
          ) / reference
        : 0;
    handData[side] = {
      tracked: intent.quality && frameAge <= camera.maxFrameAgeMs,
      ready: intent.ready,
      gripObserved: intent.gripObserved,
      grip: intent.grip,
      candidate: r.candidate,
      score: rounded(r.score),
      reason: r.reason,
      orientation: intent.orientation,
      reach: rounded(Math.hypot(intent.target.x, intent.target.y) / ARM_REACH),
      physicalReach: rounded(dist(s, h) / ARM_REACH),
      rawExtension: rounded(raw),
      aimError: rounded(dist(aim, h)),
      nextDistance: rounded(patch ? dist(patch.center, h) : 0),
      nextFromShoulder: rounded(patch ? dist(patch.center, s) : 0),
      contact: sim.contacts[side]?.hold.id ?? null,
      reserve: rounded(sim.reserve[side]),
      target: point(aim),
      hand: point(h),
      shoulder: point(s),
      features: (camera.currentFeatures[side] ?? []).map(rounded),
      landmarks: landmarks(camera.assigned[side]?.points ?? []),
      nearFrameEdge: camera.frameEdge[side],
      sloperWarning: sim.contacts[side]?.sloperWarning,
      gripScores: camera.gripScores[side],
      worldLandmarks: landmarks(camera.assigned[side]?.world ?? []),
      arm: {
        source: camera.arms[side].source,
        requested: intent.arm ?? null,
        actual: sim.rig.pose(side, true),
        load: rounded(sim.contacts[side]?.load ?? 0),
        drift: rounded(sim.contacts[side]?.drift ?? 0),
      },
    };
  }
  const events = sim.events
    .filter((e) => e.id > recordedEvent)
    .map((e) => ({
      id: e.id,
      tick: e.tick,
      kind: e.kind,
      message: e.message,
      hand: e.hand,
      holdId: e.holdId,
      deadpoint: e.deadpoint,
    }));
  if (events.length) recordedEvent = events.at(-1)!.id;
  return {
    time: 0,
    phase: "",
    route: sim.route.id,
    state: sim.state,
    pauseReason: sim.pauseReason,
    tick: sim.tick,
    catchCues: renderer.catchCues,
    curvedSloper: sim.curvedSloper,
    frameAge: rounded(frameAge),
    inferenceMs: rounded(camera.inferenceMs),
    fps: rounded(camera.fps),
    cameraSequence: camera.observation?.sequence ?? 0,
    cameraSampleTime: rounded(camera.observation?.t ?? 0),
    cameraVideoTime: rounded(camera.video.currentTime),
    controlCenter: camera.comfort.snapshot,
    recovery: {
      active: recoveryGate.active,
      reason: recoveryGate.reason,
      progress: rounded(recoveryGate.progress),
      safe: { ...camera.resetSafe },
      positionSpeed: { ...camera.positionSpeed },
    },
    view: {
      center: point(renderer.view.center),
      scale: rounded(renderer.scale),
    },
    armControl: {
      mode: camera.calibration.armMode ?? "anchors",
      gain: camera.calibration.armGain ?? 1.8,
      centers: {
        left: camera.arms.left.snapshot,
        right: camera.arms.right.snapshot,
      },
    },
    body: {
      position: point(sim.rig.com()),
      velocity: point(sim.rig.velocity()),
      angle: rounded(sim.rig.torso.getAngle()),
      angularVelocity: rounded(sim.rig.torso.getAngularVelocity()),
    },
    next: next ? { id: next.id, kind: next.kind, radius: next.radius } : null,
    hands: handData,
    pose: landmarks(camera.observation?.pose ?? []),
    events,
  };
}
window.addEventListener("beforeunload", (e) => {
  if (testRecorder.active || testRecorder.saving) {
    e.preventDefault();
    e.returnValue = "";
  }
});
function download(r: Replay) {
  const url = URL.createObjectURL(
      new Blob([JSON.stringify(r)], { type: "application/json" }),
    ),
    a = document.createElement("a");
  a.href = url;
  a.download = `crux-motion-${r.route}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
el("lab-button").onclick = () => {
  loadRoute(0);
  lab = true;
  sim.fatigue = false;
  sim.route = {
    ...sim.route,
    name: "Grip lab",
    subtitle: "Test all 3 grips, scoop & match top",
    hint: "Try Jug (fist), Crimp (claw hook), Pinch (thumb-index clamp), and Open release. Match TOP when ready.",
    holds: [
      ...sim.route.holds.slice(0, 2),
      {
        id: "lab-edge",
        p: v(-0.36, 1.52),
        kind: "crimp",
        radius: 0.13,
        direction: v(0, 1),
        label: "CRIMP",
      },
      {
        id: "lab-pinch",
        p: v(0.36, 1.52),
        kind: "pinch",
        radius: 0.15,
        direction: v(0, 1),
        label: "PINCH",
      },
      {
        id: "lab-scoop",
        p: v(0, 1.24),
        kind: "jug",
        radius: 0.17,
        direction: v(0, -1),
        label: "SCOOP",
      },
      {
        id: "top",
        p: v(0, 1.9),
        kind: "jug",
        radius: 0.25,
        direction: v(0, 1),
        match: true,
        finish: true,
        label: "TOP",
      },
    ],
  };
  updateLabels();
};
const sloperTrialButton = document.createElement("button");
sloperTrialButton.type = "button";
sloperTrialButton.id = "sloper-trial";
sloperTrialButton.hidden = true;
sloperTrialButton.onclick = () => {
  if (lab) {
    experience = "";
    loadRoute(sloperIndex);
  } else {
    curvedSloperTrial = !sim.curvedSloper;
    loadRoute(sloperIndex);
  }
};
el("lab-button").after(sloperTrialButton);
const sloperMeter = document.createElement("div");
sloperMeter.className = "gesture-bar hidden";
sloperMeter.dataset.gestureClass = "sloper";
sloperMeter.innerHTML = '<span class="gesture-bar-head"><b>SLOPER</b><em id="score-sloper">0%</em></span><div class="bar-track"><i id="bar-sloper"></i></div>';
el("gesture-bars").append(sloperMeter);
el("about-button").onclick = () =>
  showModal(
    `<div class="eyebrow">HOW TO CLIMB · BOULDERING TOPO</div><h2>Three grips. Pure physics.</h2><p>Start with relaxed Jug fists near your chest. Lowering a planted hand pulls your body up; spreading all five fingers releases. On marked routes, complete the required move before matching TOP. For a dyno, take off with both hands on the named launch holds and make CATCH your first landing.</p><div class="how-grid"><div><b>01 / THREE GRIPS + OPEN</b><p><strong>Jug:</strong> closed fist (emerald). <strong>Crimp:</strong> arched claw hook with open palm (ochre). <strong>Pinch:</strong> thumb-to-index beak/O clamp (vermilion). <strong>Open:</strong> straight spread fingers to let go.</p></div><div><b>02 / STAMINA &amp; SHAKE-OUT</b><p>Crimps drain forearms 2.8× faster than Jugs; Pinches drain 1.7×. Lower a free hand below shoulder height to shake out forearm pump, or match a REST jug to recover core stamina.</p></div><div><b>03 / TWO-HAND DYNO</b><p>While holding with both hands, pull down hard or sweep side-to-side until DYNO READY lights up, then spread BOTH hands simultaneously to launch across the wall.</p></div></div><p class="fine-print">100% local MediaPipe inference in your browser. Press C at any time to pause and recenter your comfortable reach.</p>`,
  );
function startReview() {
  cancelHandsFree();
  const wasAssisted = sim.assisted;
  replay = sim.replay();
  sim = new Simulation(routes[index], "review", replay.controller ?? "motors");
  sim.curvedSloper = !!replay.curvedSloper;
  sim.assisted = wasAssisted;
  sim.start();
  lab = false;
  review = true;
  isReview = true;
  replayIndex = 0;
  lastSeen = 0;
  hitStopRemaining = 0;
  renderer.reset();
  resetDynoFocusState();
  audio.reset();
  lastState = "";
  updateLabels();
}
function checkpoint() {
  cancelHandsFree();
  const r = sim.replay(),
    to = lastCheckpoint,
    wasAssisted = sim.assisted;
  if (!to) return;
  const copy = new Simulation(
    routes[index],
    "checkpoint practice",
    r.controller ?? "motors",
  );
  copy.assisted = wasAssisted;
  copy.curvedSloper = !!r.curvedSloper;
  copy.start();
  let n = 0;
  for (let t = 0; t < to; t++) {
    if (r.frames[n]?.tick === t) copy.applyReplayFrame(r.frames[n++]);
    copy.step();
  }
  copy.reserve = { left: 1, right: 1 };
  copy.energy = 1;
  copy.pause("Checkpoint practice · resources restored");
  sim = copy;
  checkpointPractice = true;
  el("session-mode").textContent = wasAssisted
    ? "CHECKPOINT PRACTICE · ASSISTED"
    : "CHECKPOINT PRACTICE";
  inputs = structuredClone(copy.input);
  hitStopRemaining = 0;
  renderer.reset();
  resetDynoFocusState();
  audio.reset();
  lastState = "";
}
let scoredDrill: Simulation | undefined;
function rehearsalResult(out: HTMLElement) {
  const caught = sim.state === "finished";
  const key = mode + (sim.assisted ? ":assisted" : "");
  save.rehearsalCatches ??= {};
  if (caught && scoredDrill !== sim) {
    scoredDrill = sim;
    save.rehearsalCatches[key] = (save.rehearsalCatches[key] ?? 0) + 1;
    persist();
  }
  out.innerHTML = '<div class="overlay-card attempt-print"><span class="eyebrow">RICOCHET REHEARSAL</span>' +
    (caught ? '<h2>Transfer caught.</h2>' : '<h2>Read your flight.</h2>') +
    '<canvas id="dyno-print" width="480" height="192" aria-label="Actual flight path relative to the launch and landing holds"></canvas>' +
    '<p id="dyno-feedback"></p><button class="primary" id="result-main">Back to LAUNCH</button>' +
    '<p id="retry-gesture" hidden>Rest your arms. Show two Jug fists near your chest to go again.</p>' +
    '<button class="secondary" id="full-ricochet">Climb the full Ricochet</button></div>';
  text("dyno-feedback", dynoFeedback(sim));
  if (caught) text("dyno-feedback", dynoFeedback(sim) + " · " + save.rehearsalCatches[key] + " rehearsed catches");
  printDyno(el<HTMLCanvasElement>("dyno-print"), sim);
  el("result-main").onclick = () => retryRoute(index);
  el("full-ricochet").onclick = () => {
    experience = "";
    retryRoute(ricochetIndex);
  };
}
function undertowResult(out: HTMLElement) {
  const key = mode + (sim.assisted ? ":assisted" : "");
  const books = save.undertowLines ??= {};
  const book = books[key] ??= {};
  const latest = recordLine(sim);
  if (latest.shortcut) book.dyno = latest;
  else book.jug = latest;
  persist();
  const print = document.createElement("figure");
  print.className = "undertow-print";
  const canvas = document.createElement("canvas");
  canvas.id = "undertow-print";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Topo of your actual transfers on The Undertow");
  canvas.width = 480;
  canvas.height = 234;
  const caption = document.createElement("figcaption");
  const saving = book.jug && book.dyno ? book.jug.holds.length - book.dyno.holds.length : 0;
  if (book.jug && book.dyno) {
    caption.innerHTML = '<span>Juniper · ' + book.jug.holds.length + ' jug-line moves</span>' +
      '<span>Ochre · ' + book.dyno.holds.length + ' dyno-line moves</span>';
    if (saving > 0) caption.append(" · " + saving + " saved");
  } else {
    caption.textContent = latest.holds.length + " moves · " +
      (latest.shortcut ? "Dyno line inked" : "Jug line inked");
  }
  print.append(canvas, caption);
  out.querySelector(".overlay-card")!.classList.add("attempt-print");
  el("result-main").before(print);
  const again = el("result-main");
  again.textContent = book.jug && book.dyno ? "Climb it again" : "Try the other line";
  again.onclick = () => retryRoute(index);
  printClimbedLines(canvas, sim, book);
}
function switchbackResult(out: HTMLElement) {
  const print = document.createElement("figure");
  print.className = "switchback-print";
  const canvas = document.createElement("canvas");
  canvas.width = 448;
  canvas.height = 186;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Actual catch locations on Switchback. Blue is left, ochre is right.");
  const caption = document.createElement("figcaption");
  const styles: string[] = [];
  if (sim.handSwap) styles.push(sim.handSwap === "left" ? "Left took the rail" : "Right took the rail");
  else if (sim.crossed) styles.push("Crossed through");
  if (sim.deadpoints) styles.push(sim.deadpoints === 1 ? "1 deadpoint catch" : sim.deadpoints + " deadpoint catches");
  if (styles.length) {
    const summary = document.createElement("strong");
    summary.textContent = styles.join(" · ");
    caption.append(summary);
  }
  const line = document.createElement("span");
  line.textContent = sim.catchLine.slice(-8).map(({ hand, holdId }) => {
    const label = sim.route.holds.find(h => h.id === holdId)?.label ?? holdId;
    return (hand === "left" ? "L " : "R ") + label;
  }).join(" → ");
  caption.append(line);
  print.append(canvas, caption);
  out.querySelector(".overlay-card")!.classList.add("attempt-print");
  const again = el("result-main");
  again.before(print);
  if (!isReview && sim.state === "finished") {
    again.textContent = "Climb Switchback again";
    again.onclick = () => retryRoute(index);
    const next = document.createElement("button");
    next.textContent = "Climb Granite Lip →";
    next.onclick = () => retryRoute(sloperIndex);
    out.querySelector(".result-links")!.prepend(next);
  }
  printTransfers(canvas, sim);
}
function updateOutingMap() {
  el("freerider-map").dataset.hollowComplete = String(onLedge || (experience === "freerider" && index === monsterIndex));
}
function leaveLedge() {
  if (!onLedge) return;
  onLedge = false;
  ledgeRested = false;
  audio.stopLedgeWind();
  el("game-overlay").classList.remove("outing-ledge");
}
function arriveAtLedge() {
  if (!onLedge) {
    onLedge = true;
    ledgeRested = false;
    cancelHandsFree();
    audio.playLedgeWind();
  }
  updateOutingMap();
  freeriderMap.progress(1);
  overlay();
}
function continueOuting() {
  retryRoute(monsterIndex);
}
function ledgeOverlay(out: HTMLElement) {
  out.classList.remove("hidden");
  out.classList.add("outing-ledge");
  betaButton.hidden = true;
  out.innerHTML = '<div class="ledge-panorama' + (save.reduced ? ' still' : '') + '" aria-hidden="true"></div>' +
    '<div class="overlay-card ledge-card"><span class="eyebrow">FREERIDER · EL CAPITAN</span>' +
    '<h2>Above Hollow Flake.</h2><p>The traverse is behind you. The Monster Offwidth opens above the ledge.</p>' +
    '<p id="ledge-cue">Rest your arms as long as you like.</p>' +
    '<button class="primary" id="ledge-continue">Climb the Monster →</button>' +
    '<button class="secondary" id="ledge-bookmark">Bookmark this ledge &amp; leave</button></div>';
  el("ledge-continue").onclick = continueOuting;
  el("ledge-bookmark").onclick = () => {
    save.freeriderLedge = true;
    persist();
    document.querySelector<HTMLAnchorElement>(".wordmark")!.click();
  };
}
function handsAreDownOrOpen(now: number) {
  const observed = camera.observation;
  if (!observed || now - observed.t > camera.maxFrameAgeMs) return false;
  return hands.every(side => camera.grips[side] === "release") ||
    [[11, 15], [12, 16]].every(([s, w]) => {
      const shoulder = observed.pose[s], wrist = observed.pose[w];
      return !!shoulder && !!wrist && (wrist.visibility ?? 1) > 0.5 && wrist.y > shoulder.y + 0.03;
    });
}
function updateLedge(now: number) {
  if (mode !== "camera" || !camera.ready || document.hidden || !document.hasFocus() ||
      el<HTMLDialogElement>("modal").open) return;
  const observed = camera.observation;
  if (!observed || now - observed.t > camera.maxFrameAgeMs) {
    ledgeGate.cancel();
    return;
  }
  // Lowering the hands or opening them ends the previous TOP gesture.
  // On a bookmarked return, the same deliberate break starts the next pitch.
  if (!ledgeRested) {
    ledgeRested = handsAreDownOrOpen(now);
    if (!ledgeRested) {
      text("ledge-cue", "Lower or open both hands to take a break.");
      return;
    }
  }
  if (!ledgeGate.active) ledgeGate.arm("Continue from ledge");
  if (ledgeGate.update(now, observed.sequence, freshJugPair(now))) {
    continueOuting();
    return;
  }
  text("ledge-cue", "When ready, hold two Jug fists near your chest to continue.");
}
function overlay() {
  const out = el("game-overlay");
  if (onLedge) {
    ledgeOverlay(out);
    return;
  }
  if (mode === "intro") {
    out.classList.add("hidden");
    return;
  }
  if (sim.state === "playing") {
    out.classList.add("hidden");
    return;
  }
  out.classList.remove("hidden");
  if (sim.state === "finished" || sim.state === "fallen") {
    if (sim.route.rehearsal) {
      rehearsalResult(out);
      return;
    }
    if (sim.state === "finished" && !isReview && !lab) {
      const key = `${mode}${sim.assisted ? ":assisted" : ""}${checkpointPractice ? ":checkpoint" : ""}:${routeRecordId(sim.route)}`;
      const prevBest = save.best[key];
      if (!save.cleared.includes(key)) save.cleared.push(key);
      save.best[key] = Math.min(prevBest || Infinity, sim.time);
      persist();
      renderFrontBoulderGrid();
      if (experience === "freerider" && !checkpointPractice) {
        if (index === hollowIndex) {
          arriveAtLedge();
          return;
        }
        if (index === monsterIndex) {
          save.freeriderOutingSent = true;
          save.freeriderLedge = false;
          persist();
        }
      }
    }
    out.innerHTML = `<div class="overlay-card"><span class="eyebrow">${isReview ? "BETA REVIEW" : sim.state === "finished" ? `${sim.route.difficulty} · PROBLEM SENT!` : "OFF THE WALL"}</span><h2>${sim.state === "finished" ? "Top matched." : "Back on the mat."}</h2><p>${sim.state === "finished" ? `${sim.catchCount} catches · ${sim.time.toFixed(1)} seconds${sim.longestFlight >= 0.08 ? ` · ${sim.longestFlight.toFixed(2)}s flight` : ""}${sim.apexCatchCount ? ` · ${sim.apexCatchCount} apex` : ""}` : sim.lastCause || "Shake out your hands, read the holds, and commit to the pull."}${isReview ? " · Review does not change your progress." : ""}</p><button class="primary" id="result-main">${isReview ? "Back to your climb" : sim.state === "finished" && index < routes.length - 1 ? "Next boulder →" : "Try again ↻"}</button><div class="result-links"><button id="review">Review attempt</button>${lastCheckpoint && !isReview ? '<button id="checkpoint">Practice last catch</button>' : ""}<button id="save-replay">Save replay</button></div></div>`;
    if (mode === "camera" && sim.state === "fallen" && !isReview && !lab) {
      const prompt = document.createElement("p");
      prompt.id = "retry-gesture";
      prompt.textContent = "Hold two Jug fists near your chest to retry.";
      prompt.hidden = !canGestureRetry();
      el("result-main").after(prompt);
    }
    el("result-main").onclick = () =>
      retryRoute(
        !isReview && sim.state === "finished" && index < routes.length - 1 ? index + 1 : index,
      );
    if (experience === "freerider" && index === monsterIndex && sim.state === "finished" && !isReview && !checkpointPractice) {
      out.querySelector("h2")!.textContent = "Freerider outing complete.";
      el("result-main").textContent = "Back to the atlas";
      el("result-main").onclick = () => document.querySelector<HTMLAnchorElement>(".wordmark")!.click();
    }
    if (sim.route.twoLines && sim.state === "finished" && !isReview && !checkpointPractice)
      undertowResult(out);
    if (sim.route.handoff && sim.catchLine.length) switchbackResult(out);
    el("review").onclick = startReview;
    el("save-replay").onclick = () => download(sim.replay());
    if (lastCheckpoint && !isReview) el("checkpoint").onclick = checkpoint;
  } else if (mode === "camera" && !isReview) {
    out.innerHTML = `<div class="overlay-card camera-start-card"><span class="eyebrow">HANDS-FREE START</span><h2 id="start-heading">Ready when you are.</h2><p id="start-instruction"></p><div class="start-checks"><span id="start-left"></span><span id="start-right"></span></div><div id="start-countdown" class="start-countdown" role="status" aria-live="polite"></div><button class="primary" id="resume">Begin climb →</button><button class="secondary" id="start-camera-settings">Open camera settings</button></div>`;
    el("resume").onclick = togglePause;
    el("start-camera-settings").onclick = settings;
    renderCameraStart(performance.now());
  } else {
    out.innerHTML = `<div class="overlay-card small"><span class="eyebrow">${sim.state === "ready" ? "FIND YOUR START" : "TAKE YOUR TIME"}</span><h2>${sim.state === "ready" ? "Ready when you are." : "A moment to reset."}</h2><p>${sim.pauseReason || (mode === "camera" ? "Match the start grips. Keep both hands visible, then begin." : "Drag a wrist to reach. Hold Space to pull upward. Reach for the hold marked NEXT.")}</p><button class="primary" id="resume">${sim.state === "ready" ? "Begin climb" : "Resume climb"} <span>→</span></button></div>`;
    el("resume").onclick = togglePause;
  }
}
function hud() {
  betaButton.hidden = onLedge || !!sim.route.rehearsal;
  const result = sim.state === "finished" || sim.state === "fallen";
  sloperTrialButton.hidden = isReview || !(lab || (index === sloperIndex && mode === "camera"));
  if (!sloperTrialButton.hidden) {
    const caption = lab ? "Open Sloper trial ↗"
      : sim.curvedSloper ? "Restart with Jug fist" : "Try curved Sloper grip";
    if (sloperTrialButton.textContent !== caption) sloperTrialButton.textContent = caption;
  }
  motionFeedback.classList.toggle(
    "hidden",
    mode === "intro" ||
      result || isReview ||
      (mode === "camera" && camera.calibration.armMode === "reach"),
  );
  motionFeedback.classList.toggle("dyno-ready", sim.dynoReady);
  const releaseBothBtn = document.getElementById("release-both");
  if (releaseBothBtn) {
    releaseBothBtn.classList.toggle("dyno-ready", sim.dynoReady && !result && !isReview);
    releaseBothBtn.dataset.ready = String(sim.dynoReady && !result && !isReview);
  }
  if (sim.tick !== motionTick) {
    const velocity = sim.rig.velocity();
    const changed = sim.tick < motionTick;
    shownVelocity = changed
      ? { ...velocity }
      : {
          x: shownVelocity.x + 0.12 * (velocity.x - shownVelocity.x),
          y: shownVelocity.y + 0.12 * (velocity.y - shownVelocity.y),
        };
    motionTick = sim.tick;
  }
  const moving = Math.hypot(shownVelocity.x, shownVelocity.y);
  const chargePct = Math.round(sim.dynoCharge * 100);
  text(
    "motion-label",
    sim.flight > 0
      ? sim.dynoLaunch
        ? "DYNO FLIGHT"
        : "IN FLIGHT"
      : sim.dynoReady
        ? "DYNO READY!"
        : sim.dynoSource === "swing" && sim.dynoCharge > 0.25
          ? `SWINGING · ${chargePct}%`
          : sim.dynoSource === "push" && sim.dynoCharge > 0.25
            ? `PUSHING UP · ${chargePct}%`
            : `${sim.controller === "anchors" ? "HAND ANCHORS" : "JOINT MOTORS"} · MOMENTUM`,
  );
  const sourceTag = document.getElementById("dyno-source-tag");
  if (sourceTag) {
    const tagText =
      sim.flight === 0 && sim.dynoCharge > 0.2
        ? sim.dynoSource === "swing"
          ? "SWING"
          : sim.dynoSource === "push"
            ? "PUSH UP"
            : ""
        : "";
    if (sourceTag.textContent !== tagText) sourceTag.textContent = tagText;
    sourceTag.dataset.source = sim.dynoSource;
  }
  text(
    "motion-speed",
    `${Math.abs(shownVelocity.x) > 0.12 ? (shownVelocity.x < 0 ? "← " : "→ ") : ""}${moving.toFixed(1)} m/s`,
  );
  el("motion-energy").style.width =
    `${Math.min(100, Math.max(moving / 2.4, sim.dynoCharge) * 100)}%`;
  text(
    "motion-cue",
    sim.flight > 0
      ? mode === "camera"
        ? "Reach and close both hands to catch."
        : "Aim cursor at hold · click or press G to catch!"
      : sim.dynoReady
        ? mode === "camera"
          ? "DYNO READY · Spread BOTH hands together to fly!"
          : "DYNO READY · Press V to release BOTH hands & fly!"
        : mode === "practice"
          ? "W / Space pushes up · A / D swings · V releases both hands."
          : shownVelocity.y > 0.4
            ? "Rising. Spread both hands together to fly."
            : "Sweep side to side to swing. Tuck supporting arms to pull.",
  );
  recenterButton.classList.toggle("hidden", mode !== "camera");
  recordButton.classList.toggle("hidden", mode !== "camera");
  const displayInput = isReview ? sim.input : inputs;
  orientationButton.classList.toggle("hidden", mode !== "practice");
  const total = sim.route.holds.filter((h) => h.checkpoint).length;
  const done = sim.route.holds.filter(
    (h) => h.checkpoint && sim.visited.has(h.id),
  ).length;
  freeriderMap.progress(onLedge || sim.state === "finished" ? 1 : done / (total + 1));
  el("progress-label").textContent =
    onLedge ? "Hollow Flake complete · ledge" :
    sim.route.rehearsal ? (sim.landedRouteDyno ? "Transfer caught" : "Catch the rightward dyno") :
    sim.state === "finished" ? "Top matched" :
    sim.route.handoff ? (sim.handSwap ? "Hand swap completed · Match TOP" : "Choose the high or low line") :
    `${sim.objectiveCue || "Match TOP to send"} · ${done}/${total} holds${sim.landedRouteDyno ? " · DYNO ✓" : ""}`;
  el("progress-fill").style.width =
    `${onLedge || sim.state === "finished" ? 100 : (100 * done) / Math.max(1, total)}%`;
  el("clock").textContent =
    `${String(Math.floor(sim.time / 60)).padStart(2, "0")}:${String(Math.floor(sim.time % 60)).padStart(2, "0")}`;

  // Update prominent HUD Stamina Panel (.stamina-panel)
  const corePct = Math.round(clamp(sim.energy, 0, 1) * 100),
    leftPct = Math.round(clamp(sim.reserve.left, 0, 1) * 100),
    rightPct = Math.round(clamp(sim.reserve.right, 0, 1) * 100),
    minReserve = Math.min(sim.reserve.left, sim.reserve.right),
    isPumpedLow = minReserve < 0.35 || sim.exhausted,
    isMidStamina = !isPumpedLow && (minReserve < 0.65 || sim.energy < 0.65),
    shakingOut = hands.some((s) => sim.resting(s)),
    restingHold =
      hands.some((s) => sim.contacts[s]?.hold.label === "REST") &&
      (shakingOut || (!!sim.contacts.left && !!sim.contacts.right));
  el("core-stamina-fill").style.width = `${corePct}%`;
  el("stamina-left-fill").style.width = `${leftPct}%`;
  el("stamina-right-fill").style.width = `${rightPct}%`;
  text("left-pump-pct", `${leftPct}%`);
  text("right-pump-pct", `${rightPct}%`);
  const stamPanel = el("stamina-panel");
  stamPanel.classList.toggle("low", isPumpedLow);
  stamPanel.classList.toggle("pumped", isPumpedLow);
  stamPanel.classList.toggle("mid", isMidStamina);
  stamPanel.classList.toggle("recovering", shakingOut || restingHold);
  const stamStatus = isPumpedLow
    ? "PUMPED!"
    : restingHold
      ? "RESTING"
      : shakingOut
        ? "SHAKING OUT"
        : isMidStamina
          ? "WORKING"
          : "FRESH";
  text("stamina-state", `${stamStatus} · ${corePct}%`);

  // Update Live 4-Class Gesture Confidence Bars (.gesture-bars)
  const gestureBarsEl = el("gesture-bars");
  const showGestureBars = mode === "camera" || lab;
  gestureBarsEl.classList.toggle("hidden", !showGestureBars);
  const showSloperMeter = sim.curvedSloper && !isReview;
  sloperMeter.classList.toggle("hidden", !showSloperMeter);
  gestureBarsEl.classList.toggle("with-sloper", showSloperMeter);
  gestureBarsEl.setAttribute("aria-label", showSloperMeter ? "Live gesture confidence with Sloper trial" : "Live 4-class gesture confidence");
  const activeMaxAge =
    sim.dynoCharge > 0.28 || sim.dynoReady || sim.flight > 0
      ? Math.max(camera.maxFrameAgeMs, 850)
      : camera.maxFrameAgeMs;
  if (showGestureBars) {
    const meterSide: Hand =
      !sim.contacts.left && sim.contacts.right
        ? "left"
        : !sim.contacts.right && sim.contacts.left
          ? "right"
          : selected;
    const freshCam =
      mode === "camera" &&
      !isReview &&
      !!camera.observation &&
      performance.now() - camera.observation.t <= activeMaxAge;
    const activeClass =
      mode === "camera" && !isReview
        ? freshCam
          ? camera.grips[meterSide]
          : "unknown"
        : displayInput[selected].grip;
    const rawScores =
      mode === "camera" && !isReview ? camera.classScores[meterSide] : null;
    if (showSloperMeter) {
      const pct = freshCam ? Math.round(camera.sloperScore[meterSide] * 100) : 0;
      text("score-sloper", pct + "%");
      el("bar-sloper").style.width = pct + "%";
      sloperMeter.classList.toggle("active", activeClass === "sloper");
    }
    for (const cls of ["jug", "crimp", "pinch", "release"] as const) {
      const scoreVal = rawScores
        ? freshCam
          ? clamp(rawScores[cls] ?? 0, 0, 1)
          : 0
        : activeClass === cls
          ? 1
          : 0;
      const pct = Math.round(scoreVal * 100);
      el(`bar-${cls}`).style.width = `${pct}%`;
      text(`score-${cls}`, `${pct}%`);
      gestureBarsEl
        .querySelector<HTMLElement>(`[data-gesture-class="${cls}"]`)
        ?.classList.toggle("active", activeClass === cls);
    }
  }
  if (!lab && !isReview && mode !== "intro" && sim.state === "playing") {
    const next = sim.nextHold;
    const miss = sim.catchFeedback;
    const sloperWarning = sim.contacts.left?.sloperWarning ?? sim.contacts.right?.sloperWarning;
    if (sloperWarning) {
      text("hint", sloperWarning > 0 ? "Shift your weight right under the Sloper." : "Shift your weight left under the Sloper.");
    } else if (miss && !sim.contacts[miss.side] && sim.tick - miss.tick < 100) {
      const turn = mode === "practice" && miss.message.startsWith("Turn palm") ? " · O turns palm" : "";
      text("hint", (miss.side === "left" ? "Left" : "Right") + " hand · " + miss.message + turn);
    } else if (next) {
      const free = hands.filter(side => !sim.contacts[side]);
      const dyno = sim.route.dyno;
      let instruction: string;
      if (dyno && !sim.landedRouteDyno && next.id === dyno.to && free.length === 0) {
        const direction = dyno.lateral ? (dyno.lateral > 0 ? "Swing right" : "Swing left") : "Pull up";
        instruction = sim.dynoReady ? "Release both hands now." : direction + " until DYNO READY.";
      } else if (free.length === 2) {
        instruction = "Reach and close to catch.";
      } else if (next.finish) {
        instruction = "Bring both hands to TOP and hold.";
      } else if (next.kind === "sloper") {
        instruction = sim.curvedSloper ? "Curve your fingers together and stay under the lip." : "Close a relaxed fist and stay under the lip.";
      } else if (sim.route.handoff && next.id === sim.route.handoff.lip) {
        const rail = sim.route.handoff.rail;
        const planted = hands.filter(hand => sim.contacts[hand]?.hold.id === rail);
        instruction = planted.length === 2 ? "Keep the right hand planted. Reach for HIGH or take LOW."
          : sim.handSwap ? "Pull on the planted hand. Catch HIGH near the crest, or take LOW."
          : "Match RAIL to free your left hand, or cross to HIGH. LOW is close by.";
      } else if (sim.route.twoLines && dyno && hands.every(side => sim.contacts[side]?.hold.id === dyno.from[0])) {
        instruction = "Take the jugs or swing right for DYNO RAIL.";
      } else if (dyno?.from.includes(next.id) && dyno.from[0] === dyno.from[1]) {
        instruction = "Match both hands here to set up the launch.";
      } else if (index === 0 && renderer.catchCues) {
        instruction = "Reach and close. The chalk mark shows which hand is holding.";
      } else if (free.length === 1) {
        instruction = "Reach with your " + free[0] + " hand.";
      } else {
        instruction = "Open one hand, reach, then close.";
      }
      text("hint", (next.label || "Next") + " · " + holdAction(next, sim.assisted, sim.curvedSloper) + ". " + instruction);
    }
  }
  for (const side of hands) {
    const liveCamera = mode === "camera" && !isReview;
    const fresh =
      !!camera.observation &&
      performance.now() - camera.observation.t <= activeMaxAge;
    const shownGrip = liveCamera
      ? fresh
        ? camera.grips[side]
        : "unknown"
      : displayInput[side].grip;
    let cue = document.getElementById(`${side}-gesture-cue`);
    if (!cue) {
      cue = document.createElement("small");
      cue.id = `${side}-gesture-cue`;
      cue.className = "gesture-cue";
      el(`${side}-grip`).after(cue);
    }
    const orientation = liveCamera
      ? camera.currentInput?.[side].orientation
      : displayInput[side].orientation;
    const isUndercling = shownGrip === "jug" && orientation === "down";
    el(`${side}-grip`).textContent = isUndercling
      ? "Undercling"
      : gripNames[shownGrip];
    cue.textContent = isUndercling
      ? "Curled fingers with your palm up"
      : gripCues[shownGrip];
    if (liveCamera && camera.currentInput?.[side].quality) {
      const p = camera.currentInput[side].target;
      cue.textContent += ` · reach ${Math.round((Math.hypot(p.x, p.y) / ARM_REACH) * 100)}%`;
    }
    el(`${side}-reserve`).style.width = `${sim.reserve[side] * 100}%`;
    const contactEl = el(`${side}-contact`),
      straining = !!sim.contacts[side] && sim.strain(side) > 0.72;
    contactEl.classList.toggle("strain-warn", straining);
    contactEl.closest(".hand-card")?.classList.toggle("strain-warn", straining);
    contactEl.textContent = sim.contacts[side]
      ? `${sim.contacts[side]!.hold.direction.y < -0.5 ? "Undercling" : gripNames[sim.contacts[side]!.hold.kind]} · held${straining ? " · straining!" : ""}`
      : displayInput[side].target.y < 0.2
        ? "Unloaded · recovering"
        : "Free · reach";
  }
  if (mode === "camera" && camera.ready && !calibrating) {
    const fresh =
      !!camera.observation &&
      performance.now() - camera.observation.t <= activeMaxAge;
    const tracked =
      hands.every((s) => camera.currentInput?.[s].quality) && fresh;
    el("camera-status").textContent =
      `${camera.delegate} · ${Math.round(camera.fps)} fps · inference ${Math.round(camera.inferenceMs)} ms · ${tracked ? "Both arms tracked" : fresh ? "Brief position protection — check each hand" : "Waiting for a fresh camera frame"}`;
    let diagnostic = document.getElementById("recognition-status");
    if (!diagnostic) {
      diagnostic = document.createElement("p");
      diagnostic.id = "recognition-status";
      diagnostic.className = "recognition-status";
      el("camera-status").after(diagnostic);
    }
    diagnostic.textContent = hands
      .map((side) => {
        const r = camera.recognition[side];
        const name =
          r.candidate === "jug" &&
          camera.currentInput?.[side].orientation === "down"
            ? "Undercling"
            : gripNames[r.candidate];
        return `${side === "left" ? "L" : "R"}: ${fresh ? r.reason : "Frame delayed"} · ${name} · match ${Math.round(r.score * 100)}%`;
      })
      .join("\n");
  }
  el("recognition-status")?.classList.toggle("hidden", mode !== "camera");
  if (lastState !== sim.state) {
    lastState = sim.state;
    overlay();
  }
}
let wasSwaying = false;
const approachScalar = (cur: number, goal: number, maxStep: number) =>
  cur + clamp(goal - cur, -maxStep, maxStep);
function nearAirborneCatchHold(): boolean {
  for (const side of hands) {
    const aim = sim.rig.aim(side, inputs);
    for (const h of sim.route.holds) {
      if (sim.route.start.includes(h.id) || launchHoldIds.has(h.id)) continue;
      const patch = h.match
        ? add(h.p, v(side === "left" ? -0.09 : 0.09, 0))
        : h.p;
      if (Math.min(dist(aim, h.p), dist(aim, patch)) <= 0.3) return true;
    }
  }
  return false;
}
function frame(t: number) {
  if (mode === "intro" && document.hidden) {
    last = t;
    requestAnimationFrame(frame);
    return;
  }
  // Practice already caps elapsed physics time and pauses on blur. A single
  // slow rendered frame should not interrupt a held keyboard move.
  const stallLimitMs = mode === "camera" ? 250 : 1000;
  if (t - last > stallLimitMs && sim.state === "playing" && mode !== "intro" && !review) {
    if (mode === "camera") recoverCamera("Game frames delayed");
    else sim.pause("Processing paused. Resume when you are ready.");
  }
  const dt = Math.min((t - last) / 1000, 0.1);
  last = t;
  const maxAge =
    sim.dynoCharge > 0.28 || sim.dynoReady || sim.flight > 0
      ? Math.max(camera.maxFrameAgeMs, 850)
      : camera.maxFrameAgeMs;
  if (
    mode === "camera" &&
    !review &&
    sim.state === "playing" &&
    (!camera.observation || t - camera.observation.t > maxAge)
  ) {
    recoverCamera("Camera frames delayed");
  }
  if (mode === "practice" && !review) {
    const airborne =
      sim.state === "playing" && !sim.contacts.left && !sim.contacts.right;
    const swayOffset = (swayRight ? 0.42 : 0) - (swayLeft ? 0.42 : 0);
    if (airborne && !dragging) {
      for (const side of hands) {
        if (pointerActive) {
          inputs[side].target = sub(
            add(pointer, v(side === "left" ? -0.085 : 0.085, 0)),
            sim.rig.shoulder(side),
          );
        } else {
          inputs[side].target.x = approachScalar(
            inputs[side].target.x,
            side === "left" ? -0.09 : 0.09,
            3.2 * dt,
          );
          inputs[side].target.y = approachScalar(
            inputs[side].target.y,
            0.68,
            3.2 * dt,
          );
        }
      }
    } else {
      for (const side of hands) {
        const baseX = side === "left" ? -0.12 : 0.12;
        if (pull || extend || swayOffset !== 0) {
          if (pull || extend) {
            inputs[side].target.y = approachScalar(
              inputs[side].target.y,
              pull ? 0.16 : 0.74,
              2.0 * dt,
            );
          }
          const goalX =
            baseX + (sim.rig instanceof AnchorRig ? -swayOffset : swayOffset);
          inputs[side].target.x = approachScalar(
            inputs[side].target.x,
            goalX,
            2.1 * dt,
          );
        } else if (wasSwaying && sim.contacts[side]) {
          inputs[side].target.x = approachScalar(
            inputs[side].target.x,
            baseX,
            2.1 * dt,
          );
          if (Math.abs(inputs[side].target.x - baseX) > 1e-4) {
            /* Keep smoothing back to neutral */
          }
        }
      }
    }
    wasSwaying =
      swayOffset !== 0 ||
      hands.some(
        (side) =>
          !!sim.contacts[side] &&
          Math.abs(inputs[side].target.x - (side === "left" ? -0.12 : 0.12)) >
            1e-3,
      );
    if (dragging) {
      inputs[selected].target = sub(pointer, sim.rig.shoulder(selected));
      inputs[selected].grip = "release";
      inputs[selected].ready = false;
    }
  }
  updateCalibration(t);
  if (onLedge) updateLedge(t);
  if (sim.state === "fallen" || sim.state === "finished") updateGestureRetry(t);
  updateCameraStart(t);
  if (mode !== "intro" && !review) sim.setInput(inputs);
  const liveFocusAllowed =
    (mode === "camera" || mode === "practice") &&
    !review &&
    !isReview &&
    sim.state === "playing" &&
    !save.reduced &&
    save.dynoSlowMo !== false;
  let stepTimeScale = 1;
  if (!liveFocusAllowed) {
    dynoFocusRemaining = 0;
    currentTimeScale = 1;
    renderer.dynoFocus = 0;
    if (mode === "intro" || review || isReview || sim.state !== "playing") {
      prevDynoReadyForFocus = sim.dynoReady;
    }
  } else {
    if (dynoFocusCooldown > 0) {
      dynoFocusCooldown = Math.max(0, dynoFocusCooldown - dt);
    }
    if (dynoFocusRemaining > 0) {
      if (!sim.dynoReady || (!sim.contacts.left && !sim.contacts.right)) {
        dynoFocusRemaining = 0;
        dynoFocusCooldown = 1.1;
      } else {
        dynoFocusRemaining = Math.max(0, dynoFocusRemaining - dt);
        if (dynoFocusRemaining <= 0) {
          dynoFocusRemaining = 0;
          dynoFocusCooldown = 1.1;
        }
      }
    }
    if (
      dynoFocusRemaining > 0 &&
      sim.dynoReady &&
      (sim.contacts.left || sim.contacts.right)
    ) {
      const bothReleasingNow =
        inputs.left.grip === "release" && inputs.right.grip === "release";
      stepTimeScale = bothReleasingNow ? 1 : 0.38;
    } else if (
      !sim.contacts.left &&
      !sim.contacts.right &&
      sim.dynoLaunch &&
      sim.flight >= 0.05 &&
      Math.abs(sim.rig.velocity().y) < 0.9 &&
      apexFocusUsed < 0.26 &&
      nearAirborneCatchHold()
    ) {
      apexFocusUsed += dt;
      stepTimeScale = 0.54;
    }
  }
  if (hitStopRemaining > 0) {
    hitStopRemaining = Math.max(0, hitStopRemaining - dt);
  } else {
    accumulator += dt * stepTimeScale;
    while (accumulator >= sim.dt) {
      if (mode === "intro" && introReplay && !save.reduced) {
        if (sim.state === "playing" && sim.tick < introReplay.duration) {
          while (introReplay.frames[introReplayCursor]?.tick <= sim.tick) {
            sim.applyReplayFrame(introReplay.frames[introReplayCursor++]);
          }
          sim.step();
        }
        accumulator -= sim.dt;
        continue;
      }
      if (review && replay) {
        while (replay.frames[replayIndex]?.tick <= sim.tick) {
          sim.applyReplayFrame(replay.frames[replayIndex++]);
        }
        if (sim.tick >= replay.duration) {
          sim.pause("Review complete");
          review = false;
        }
      }
      if (sim.contacts.left) recentHeldHolds.left = sim.contacts.left.hold.id;
      if (sim.contacts.right)
        recentHeldHolds.right = sim.contacts.right.hold.id;
      const preDynoVec =
        sim.dynoVector.y > 0 || Math.abs(sim.dynoVector.x) > 0
          ? { ...sim.dynoVector }
          : lastKnownDynoVector;
      if (sim.dynoVector.y > 0 || Math.abs(sim.dynoVector.x) > 0) {
        lastKnownDynoVector = { ...sim.dynoVector };
      }
      sim.step();
      if (sim.rehearsalAttempt && sim.flight > 0 && t - lastDrillTrackingGap <= 250)
        sim.rehearsalAttempt.trackingInterrupted = true;
      if (sim.catchCount > lastCatchCountForFocus) {
        lastCatchCountForFocus = sim.catchCount;
        dynoFocusCooldown = 0;
        apexFocusUsed = 0;
      }
      if (!wasDynoLaunch && sim.dynoLaunch) {
        apexFocusUsed = 0;
        launchHoldIds = new Set(
          [recentHeldHolds.left, recentHeldHolds.right].filter(
            (id): id is string => !!id,
          ),
        );
        if (mode === "camera" && !review && !isReview) {
          const flightVec =
            sim.dynoVector.y > 0.8
              ? sim.dynoVector
              : preDynoVec.y > 0.8
                ? preDynoVec
                : sim.rig.velocity();
          camera.assistDynoFlight(flightVec);
        }
      }
      wasDynoLaunch = sim.dynoLaunch;
      const stepFocusAllowed =
        (mode === "camera" || mode === "practice") &&
        !review &&
        !isReview &&
        sim.state === "playing" &&
        !save.reduced &&
        save.dynoSlowMo !== false;
      if (stepFocusAllowed) {
        if (
          !prevDynoReadyForFocus &&
          sim.dynoReady &&
          (sim.contacts.left || sim.contacts.right) &&
          dynoFocusCooldown <= 0
        ) {
          dynoFocusRemaining = 0.62;
          audio.playDynoFocus();
        } else if (
          dynoFocusRemaining > 0 &&
          (!sim.dynoReady || (!sim.contacts.left && !sim.contacts.right))
        ) {
          dynoFocusRemaining = 0;
          dynoFocusCooldown = 1.1;
        }
      }
      prevDynoReadyForFocus = sim.dynoReady;
      accumulator -= sim.dt;
    }
  }
  const postFocusAllowed =
    (mode === "camera" || mode === "practice") &&
    !review &&
    !isReview &&
    sim.state === "playing" &&
    !save.reduced &&
    save.dynoSlowMo !== false;
  if (!postFocusAllowed) {
    dynoFocusRemaining = 0;
    currentTimeScale = 1;
    renderer.dynoFocus = 0;
  } else if (
    dynoFocusRemaining > 0 &&
    sim.dynoReady &&
    (sim.contacts.left || sim.contacts.right)
  ) {
    currentTimeScale = 0.38;
    renderer.dynoFocus = clamp(dynoFocusRemaining / 0.62, 0.38, 1);
  } else if (
    !sim.contacts.left &&
    !sim.contacts.right &&
    sim.dynoLaunch &&
    sim.flight >= 0.05 &&
    Math.abs(sim.rig.velocity().y) < 0.9 &&
    apexFocusUsed < 0.26 &&
    nearAirborneCatchHold()
  ) {
    currentTimeScale = 0.54;
    renderer.dynoFocus = clamp(1 - apexFocusUsed / 0.26, 0.3, 0.72);
  } else {
    currentTimeScale = 1;
    renderer.dynoFocus = 0;
  }
  if (mode === "intro" && introReplay && !save.reduced) {
    if (canvas.dataset.demoTick !== String(sim.tick)) {
      canvas.dataset.demoTick = String(sim.tick);
    }
    if (
      !introLoading &&
      (sim.state === "finished" ||
        sim.state === "fallen" ||
        sim.tick >= introReplay.duration)
    ) {
      introHoldElapsed += dt;
      if (introHoldElapsed >= 1.2) {
        introHoldElapsed = 0;
        void previewIntroRoute(index);
      }
    }
  }
  if (mode !== "intro") {
    for (const e of sim.events)
      if (e.id > lastSeen) {
        lastSeen = e.id;
        if (e.kind === "catch" && sim.visited.size > seenVisited) {
          seenVisited = sim.visited.size;
          lastCheckpoint = sim.tick;
        }
        if ((e.impact === "apex" || e.impact === "dyno") && !save.reduced) {
          hitStopRemaining = mode === "camera" && !isReview ? 0.024 : 0.042;
        }
      }
    audio.play(sim.events);
  }
  renderer.render(sim, selected, mode !== "intro" && !onLedge, dt);
  if (testRecorder.active) {
    const elapsed = (t - testRecorder.started) / 1000;
    text("recording-clock", `● RECORDING ${Math.floor(elapsed)} / 60s`);
    text(
      "recording-prompt",
      recoveryGate.active
        ? "Return hands into the guide, match held grips and settle. Resume is automatic."
        : testPrompt(testRecorder.scenario, elapsed),
    );
    if (elapsed >= 15 && !testStartQueued) {
      testStartQueued = true;
      armCameraStart();
    }
    testRecorder.update(
      t,
      canvas,
      camera.video,
      camera.video.parentElement?.querySelector("canvas") ?? null,
      () => recordingFrame(t),
    );
  }
  if (t - lastHud > 80 || sim.dynoReady !== lastDynoReady) {
    lastHud = t;
    lastDynoReady = sim.dynoReady;
    hud();
  }
  requestAnimationFrame(frame);
}
if (deepLinkMode === "practice") {
  enter("practice");
} else {
  setIntroStaticPose(index);
  if (!save.reduced) void previewIntroRoute(index);
}
requestAnimationFrame(frame);
// Read-only diagnostics for integration tests and local troubleshooting.
Object.defineProperty(window, "cruxMotion", {
  value: {
    get snapshot() {
      return sim.summary();
    },
    get route() {
      return index;
    },
    get assisted() {
      return sim.assisted;
    },
    get dynoCharge() {
      return sim.dynoCharge;
    },
    get dynoReady() {
      return sim.dynoReady;
    },
    get dynoWindowRemaining() {
      return sim.dynoWindowRemaining;
    },
    get dynoSource() {
      return sim.dynoSource;
    },
    get dynoLaunch() {
      return sim.dynoLaunch;
    },
    get timeScale() {
      return currentTimeScale;
    },
    get delegate() {
      return camera.delegate;
    },
    get camera() {
      return {
        ready: camera.ready,
        provider: camera.provider,
        delegate: camera.delegate,
        frames: camera.sequence,
        inferenceMs: camera.inferenceMs,
        tracks: camera.stream?.getTracks().length || 0,
      };
    },
  },
  writable: false,
});
