// Research probes. All runs create fresh worlds and only use the public input path.
import assert from "node:assert/strict";
import { ricochetRehearsal, routes } from "../src/core/levels";
import { sub, v } from "../src/core/math";
import { cloneInputs, Simulation } from "../src/core/Simulation";
import {
  hands,
  initialInputs,
  type Grip,
  type Hand,
  type Replay,
  type Route,
} from "../src/core/types";
import { Camera } from "../src/tracking/Camera";
import { observation } from "../tests/fixtures/hands";
import { pilot } from "./pilot";

type Channel = "both" | "wrist" | "gesture";

function sampledAttempt(
  route: Route,
  replay: Replay,
  stride: number,
  phase: number,
  channel: Channel,
) {
  const sim = new Simulation(route, "design probe", "anchors");
  sim.start();
  let cursor = 0;
  let source = cloneInputs(sim.input);
  let sample = cloneInputs(source);
  for (
    let tick = 0;
    tick < replay.duration + 120 && sim.state === "playing";
    tick++
  ) {
    while (
      cursor < replay.frames.length &&
      replay.frames[cursor].tick <= tick
    ) {
      source = replay.frames[cursor++].input;
    }
    if (tick === 0 || tick % stride === phase) sample = source;
    const input = cloneInputs(channel === "wrist" ? source : sample);
    if (channel !== "both") {
      for (const hand of hands) {
        input[hand].target = (channel === "wrist" ? sample : source)[
          hand
        ].target;
      }
    }
    sim.setInput(input);
    sim.step();
  }
  return { finished: sim.state === "finished", marked: sim.landedRouteDyno };
}

const scenarios = [
  { route: routes[0], index: 0 },
  { route: ricochetRehearsal, index: 9 },
  { route: routes[10], index: 10 },
  { route: routes[17], index: 17, skipDyno: true },
  { route: routes[17], index: 17, skipDyno: false },
];
for (const { route, index, skipDyno } of scenarios) {
  const baseline = pilot(index, { controller: "anchors", route, skipDyno });
  assert.equal(baseline.state, "finished");
  const replay = baseline.replay();
  assert.deepEqual(sampledAttempt(route, replay, 1, 0, "both"), {
    finished: true,
    marked: baseline.landedRouteDyno,
  });
  const name =
    route.name +
    (skipDyno === undefined ? "" : skipDyno ? " (jugs)" : " (rail)");
  for (const rate of [30, 15, 10]) {
    const stride = 120 / rate;
    const counts = [];
    for (const channel of ["both", "wrist", "gesture"] as const) {
      let clears = 0;
      for (let phase = 0; phase < stride; phase++) {
        const run = sampledAttempt(route, replay, stride, phase, channel);
        if (run.finished && run.marked === baseline.landedRouteDyno) clears++;
      }
      counts.push(clears);
    }
    console.log(
      name,
      rate + " Hz, eligible phases " + stride,
      "clears (both/wrist/gesture)",
      counts.join("/"),
    );
  }
}

// Extend just the paired grip + aim at open-to-close transitions. This edits
// the scripted player's pacing, leaving catch tolerances and physics intact.
function leaveTimeToCatch(replay: Replay, dwell: number): Replay {
  let extraTicks = 0;
  let last = replay.frames[0].input;
  const frames = replay.frames.map((frame) => {
    const delayed = { ...frame, tick: frame.tick + extraTicks };
    if (
      hands.some(
        (hand) => last[hand].grip === "release" && frame.input[hand].ready,
      )
    ) {
      extraTicks += dwell;
    }
    last = frame.input;
    return delayed;
  });
  return { ...replay, duration: replay.duration + extraTicks, frames };
}
const warmup = pilot(0, { controller: "anchors" }).replay();
for (const dwell of [0, 6, 12, 18]) {
  const paced = leaveTimeToCatch(warmup, dwell);
  const clears = [30, 15, 10].map((rate) => {
    const stride = 120 / rate;
    return Array.from(
      { length: stride },
      (_, phase) =>
        sampledAttempt(routes[0], paced, stride, phase, "both").finished,
    ).filter(Boolean).length;
  });
  console.log(
    "Warmup close-and-aim dwell",
    dwell / 120,
    "s, clears at 30/15/10 Hz",
    clears.join("/"),
  );
}

// Mirror an exchange onto one of the two starting jugs. The incoming hand
// visits the rail, takes the weight, and the original hand reaches an exit.
function exchange(
  lead: Hand,
  rate: number,
  phase: number,
  match: boolean,
  grip: Grip,
) {
  const follower = lead === "left" ? "right" : "left";
  const sign = lead === "left" ? -1 : 1;
  const route = structuredClone(routes[0]);
  const rail = route.holds.find(
    (h) => h.id === route.start[lead === "left" ? 0 : 1],
  )!;
  rail.match = match;
  const exit = { ...route.holds[2], id: "exit", p: v(sign * 0.52, 1.48) };
  route.holds = [...route.holds.slice(0, 2), exit];
  const sim = new Simulation(route, "design probe", "anchors");
  sim.start();
  const input = cloneInputs(sim.input);
  let matched = false,
    transferred = false,
    supportLost = false;
  let leadOnExit = false,
    slips = 0;
  let latestEvent = 0;
  for (let tick = 0; tick < 210 && sim.state === "playing"; tick++) {
    if (tick === 0 || tick % (120 / rate) === phase) {
      const set = (
        hand: Hand,
        shape: Grip,
        target: { x: number; y: number },
      ) => {
        input[hand].grip = shape;
        input[hand].ready = shape !== "release";
        input[hand].target = target;
      };
      const railPatch = v(rail.p.x - sign * 0.09, rail.p.y);
      if (tick < 96 || !matched) {
        set(lead, "jug", v(-sign * 0.04, 0.4));
        const shape = tick < 30 ? "jug" : tick < 55 ? "release" : grip;
        const target =
          tick < 30
            ? sim.input[follower].target
            : sub(railPatch, sim.rig.shoulder(follower));
        set(follower, shape, target);
      } else {
        set(follower, grip, v(-sign * 0.11, 0.34));
        set(
          lead,
          tick < 126 ? "release" : "jug",
          sub(exit.p, sim.rig.shoulder(lead)),
        );
      }
      sim.setInput(input);
    }
    sim.step();
    for (const e of sim.events) {
      if (e.id > latestEvent && e.kind === "slip") slips++;
      latestEvent = Math.max(latestEvent, e.id);
    }
    const leadHold = sim.contacts[lead]?.hold.id;
    const followerHold = sim.contacts[follower]?.hold.id;
    if (leadHold === rail.id && followerHold === rail.id) matched = true;
    if (matched && !leadHold && followerHold === rail.id) transferred = true;
    if (!leadHold && !followerHold) supportLost = true;
    if (transferred && leadHold === exit.id && followerHold === rail.id)
      leadOnExit = true;
  }
  return { matched, success: leadOnExit && !supportLost && slips === 0 };
}

for (const rate of [30, 15, 10]) {
  for (const [match, grip] of [
    [true, "jug"],
    [false, "jug"],
    [true, "pinch"],
  ] as const) {
    let matched = 0,
      finished = 0,
      runs = 0;
    for (const lead of hands) {
      for (let phase = 0; phase < 120 / rate; phase++) {
        const run = exchange(lead, rate, phase, match, grip);
        matched += Number(run.matched);
        finished += Number(run.success);
        runs++;
      }
    }
    console.log("Exchange", rate, { match, grip, matched, finished, runs });
  }
}

// One planted hand lifts the body. Only the opposite hand opens. Compare
// three trajectories against the *same* in-memory high jug and catch pose.
function supportedReach(
  lead: Hand,
  profile: "still" | "slow" | "pulse",
  rate: number,
  phase: number,
  closeTick?: number,
) {
  const free = lead === "left" ? "right" : "left";
  const sign = lead === "left" ? -1 : 1;
  const route = structuredClone(routes[0]);
  const lip = {
    ...route.holds[2],
    id: "lip",
    p: v(-sign * 0.3, 1.59),
    radius: 0.12,
  };
  route.holds = [...route.holds.slice(0, 2), lip];
  const sim = new Simulation(route, "design probe", "anchors");
  sim.start();
  const input = cloneInputs(sim.input);
  let caught = false,
    lostPlant = false,
    peakRiseSpeed = 0;
  let approachSpeed: number | undefined;
  for (let tick = 0; tick < 300 && sim.state === "playing"; tick++) {
    if (tick === 0 || tick % (120 / rate) === phase) {
      let pull = 0;
      if (profile === "slow")
        pull = Math.min(1, Math.max(0, (tick - 96) / 140));
      if (profile === "pulse")
        pull = Math.min(
          1,
          Math.max(0, (tick - 96) / 24),
          Math.max(0, (174 - tick) / 28),
        );
      input[lead].target = v(sign * 0.1, 0.6 - pull * 0.4);
      input[free].target = v(-sign * 0.14, 0.66);
      const close = closeTick ?? (profile === "slow" ? 223 : 125);
      input[free].grip = tick < 35 || tick >= close ? "jug" : "release";
      input[free].ready = input[free].grip === "jug";
      sim.setInput(input);
    }
    const speedBeforeStep = sim.rig.velocity().y;
    sim.step();
    if (
      !sim.contacts[lead] ||
      sim.contacts[lead]?.hold.id !== route.start[lead === "left" ? 0 : 1]
    )
      lostPlant = true;
    if (tick >= 96) peakRiseSpeed = Math.max(peakRiseSpeed, speedBeforeStep);
    if (sim.contacts[free]?.hold.id === "lip") {
      caught = true;
      approachSpeed = speedBeforeStep;
      break;
    }
  }
  return { caught: caught && !lostPlant, peakRiseSpeed, approachSpeed };
}
for (const profile of ["still", "slow", "pulse"] as const) {
  let passes = 0,
    runs = 0;
  const speeds = [];
  for (const lead of hands) {
    for (const rate of [30, 15, 10]) {
      for (let phase = 0; phase < 120 / rate; phase++) {
        const result = supportedReach(lead, profile, rate, phase);
        passes += Number(result.caught);
        speeds.push(result.peakRiseSpeed);
        runs++;
      }
    }
  }
  console.log("Supported reach", profile, {
    passes,
    runs,
    peakRiseRange: [Math.min(...speeds), Math.max(...speeds)],
  });
}
for (const closeTick of [108, 126, 144, 162, 180]) {
  const speeds = [];
  for (const lead of hands) {
    for (let phase = 0; phase < 8; phase++) {
      const attempt = supportedReach(lead, "pulse", 15, phase, closeTick);
      if (attempt.caught && attempt.approachSpeed !== undefined)
        speeds.push(attempt.approachSpeed);
    }
  }
  console.log(
    "Supported pulse, 15 Hz",
    (closeTick - 96) / 120,
    "s from pull to requested close",
    {
      caught: speeds.length,
      runs: 16,
      speedAtCatch: speeds.length
        ? [Math.min(...speeds), Math.max(...speeds)]
        : null,
    },
  );
}

// Try three relaxed drapes using the same synthetic palm and thumb. Lay the
// fingertips parallel, curling consecutive segments toward the camera.
// These invented landmarks only test how the current classifier reacts.
function drapedHand(side: Hand, degrees: number, rate: number) {
  const camera = new Camera({} as HTMLVideoElement);
  const pose = initialInputs();
  let everReleased = false;
  for (let n = 0; n < 2 * rate; n++) {
    const testShape = n >= rate;
    pose[side].grip = testShape ? "release" : "jug";
    const frame = observation(pose, n, (n * 1000) / rate);
    if (testShape) {
      const points = frame.detections.find((d) => d.label === side)!.points;
      const source = points.map((p) => ({ ...p }));
      for (const base of [5, 9, 13, 17]) {
        for (let i = 1; i <= 3; i++) {
          const j = base + i;
          const length =
            ((source[j - 1].y - source[j].y) * frame.height) / frame.width;
          const angle = (i * degrees * Math.PI) / 180;
          points[j].x = points[base].x;
          points[j].y =
            points[j - 1].y -
            (length * Math.cos(angle) * frame.width) / frame.height;
          points[j].z = (points[j - 1].z ?? 0) - length * Math.sin(angle);
        }
      }
    }
    camera.process(frame);
    if (n === rate - 1) assert.equal(camera.currentInput?.[side].grip, "jug");
    if (testShape && camera.currentInput?.[side].grip === "release")
      everReleased = true;
  }
  return { everReleased, final: camera.currentInput?.[side].grip };
}
for (const degrees of [8, 16, 24]) {
  const runs = hands.flatMap((side) =>
    [30, 15, 10].map((rate) => drapedHand(side, degrees, rate)),
  );
  const finalLabels = [...new Set(runs.map((run) => run.final))];
  console.log("Draped fingers", degrees, {
    releaseSeen: runs.filter((run) => run.everReleased).length,
    runs: runs.length,
    finalLabels,
  });
}
