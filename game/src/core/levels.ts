import type { Hold, Route, Grip } from "./types";
import { v } from "./math";
const hold = (
  id: string,
  x: number,
  y: number,
  kind: Hold["kind"] = "jug",
  opts: Partial<Hold> = {},
): Hold => ({
  id,
  p: v(x, y),
  kind,
  direction: v(0, 1),
  radius: kind === "crimp" ? 0.115 : kind === "pinch" ? 0.14 : 0.19,
  ...opts,
});
const names = [
  "Warmup Buckets",
  "Campus Rungs",
  "Razor Edges",
  "Twin Fins",
  "Pendulum Traverse",
  "Cross-Body",
  "Launchpad",
  "Under the Roof",
  "Split Decision",
  "Ricochet",
  "Vice Grip",
  "The King Line",
  "Freeblast Slab",
  "Hollow Flake",
  "Monster Offwidth",
  "The Boulder Problem",
  "Enduro Corner",
  "The Undertow",
  "Switchback",
  "Granite Lip",
];
const hints = [
  "Start with relaxed Jug fists near your chest. Lower the supporting fist a little to pull up. Open the other hand, reach toward the glowing hold, then close into a Jug.",
  "Pull up and reach each symmetric campus rung in turn — or skip a rung straight to the next bucket.",
  "Claw hook · bend finger joints, palm open. Shake out a lowered free hand or detour to the side REST jug.",
  "Touch thumb & index tips out in front (beak/O-pinch). Squeeze opposing left and right pinch tufas up the pillar.",
  "Release one hand and ride your lateral pendulum swing across the wide traverse jugs.",
  "Cross one arm past your centerline onto the offset Jug & Pinch sequence, then uncross to TOP.",
  "Pull down hard on the launch jugs, open both hands together to dyno across the gap, and catch the big match bucket.",
  "Turn your palm up to scoop the inverted roof hold while your high hand opposes around the lip.",
  "Pick your beta: 2 fast high-drain Crimps up the left rail, or the 4-Jug endurance arc with a REST on the right.",
  "Match the offset launch bucket, build lateral swing, and launch a two-hand dyno across the wall.",
  "Match LAUNCH on the right. Swing left, open both hands, and catch across the gap. Turn your palm sideways for the pinch above.",
  "Six-move king line: pinch off the ground, breathe on the REST jug, dyno the gap, and crimp to TOP.",
  "Follow the edges right, then ease back left. Keep one hand settled while the other changes grip.",
  "Start on the high flake. Reach down and left to the LOW jug before turning back up the seam.",
  "Work up the two lips of the crack. Alternate your pinches and turn your palm sideways on the marked rails.",
  "Settle on the thumb pinch, reach wide left to the edge, then change back to a Jug for the bucket.",
  "Work the corner in pairs of moves. Catch each edge, then use the finishing rail to traverse out right.",
  "Follow the jugs around the opening. From SHELF, there’s also a rightward dyno straight to the rail.",
  "Take RAIL. Trade hands to free your left, or cross straight through. Pull on the planted hand to catch HIGH, or use LOW to recover.",
  "Close a Jug fist on the rounded Sloper. Keep your weight underneath it and reach for the shelf.",
];
const beats = [
  "B1 · Jugs",
  "B1 · Jug Ladder",
  "B2 · Crimps & Rest",
  "B2 · Pinch Pillar",
  "B3 · Swing Line",
  "B3 · Twist & Reach",
  "B3 · Vertical Dyno",
  "B4 · Undercling Lip",
  "B4 · Dual Beta",
  "B5 · Rightward Dyno",
  "B5 · Leftward Dyno",
  "B6 · Full Boulder",
  "B4 · Precision slab",
  "B5 · Descending traverse",
  "B5 · Opposing pinches",
  "B6 · Lateral crux",
  "B6 · Endurance corner",
  "B4 · Jug line or dyno",
  "B3 · Hand swap & deadpoint",
  "B3 · Sloper traverse",
];
const difficulties = [
  "B1",
  "B1",
  "B2",
  "B2",
  "B3",
  "B3",
  "B3",
  "B4",
  "B4",
  "B5",
  "B5",
  "B6",
  "B4", "B5", "B5", "B6", "B6", "B4", "B3", "B3",
];
export const routes: Route[] = names.map((name, i) => {
  const h: Hold[] = [
    hold("start-l", -0.32, 1.1, "jug", { label: "START" }),
    hold("start-r", 0.32, 1.1, "jug", { label: "START" }),
  ];
  let topOffset = 0.32;
  let dyno: Route["dyno"];
  let topX = 0;
  let handoff: Route["handoff"];
  switch (i) {
    case 0: // 1. Warmup Buckets (B1 · Jugs) — generous alternating jugs to TOP
      h.push(hold("move-0", -0.22, 1.36, "jug", { checkpoint: true, label: "1", radius: 0.19 }));
      h.push(hold("move-1", 0.18, 1.62, "jug", { checkpoint: true, label: "2", radius: 0.19 }));
      h.push(hold("move-2", -0.14, 1.88, "jug", { checkpoint: true, label: "3", radius: 0.19 }));
      break;
    case 1: // 2. Campus Rungs (B1 · Jug Ladder) — symmetric center/offset campus rungs
      h.push(hold("move-0", 0.0, 1.38, "jug", { checkpoint: true, label: "1", match: true }));
      h.push(hold("move-1", -0.20, 1.64, "jug", { checkpoint: true, label: "2" }));
      h.push(hold("move-2", 0.20, 1.90, "jug", { checkpoint: true, label: "3" }));
      h.push(hold("move-3", 0.0, 2.16, "jug", { checkpoint: true, label: "4", match: true }));
      break;
    case 2: // 3. Razor Edges (B2 · Crimps & Rest) — sharp crimp rails + optional side REST jug
      h.push(hold("move-0", -0.28, 1.42, "crimp", { checkpoint: true, label: "1" }));
      h.push(hold("move-1", 0.24, 1.68, "crimp", { checkpoint: true, label: "2" }));
      h.push(hold("rest", 0.48, 1.66, "jug", { match: true, label: "REST", radius: 0.18 }));
      h.push(hold("move-2", -0.18, 1.94, "crimp", { checkpoint: true, label: "3" }));
      break;
    case 3: // 4. Twin Fins (B2 · Pinch Pillar) — opposing left/right pinch tufas
      h.push(hold("move-0", -0.36, 1.40, "pinch", { checkpoint: true, label: "1" }));
      h.push(hold("move-1", 0.30, 1.66, "pinch", { checkpoint: true, label: "2" }));
      h.push(hold("move-2", -0.26, 1.92, "pinch", { checkpoint: true, label: "3" }));
      h.push(hold("move-3", 0.22, 2.18, "pinch", { checkpoint: true, label: "4" }));
      break;
    case 4: // 5. Pendulum Traverse (B3 · Swing Line) — wide sweeping lateral traverse
      h.push(hold("move-0", -0.62, 1.4, "jug", { checkpoint: true, label: "1" }));
      h.push(hold("move-1", -0.18, 1.65, "jug", { checkpoint: true, label: "2" }));
      h.push(hold("move-2", 0.51, 1.58, "jug", { checkpoint: true, label: "3" }));
      h.push(hold("move-3", 0.16, 1.92, "jug", { checkpoint: true, label: "4" }));
      break;
    case 5: // 6. Cross-Body (B3 · Twist & Reach) — tight centerline-crossing Jug & Pinch offsets
      h.push(hold("move-0", 0.34, 1.43, "jug", { checkpoint: true, label: "1" }));
      h.push(hold("move-1", -0.32, 1.74, "pinch", { checkpoint: true, label: "2" }));
      h.push(hold("move-2", 0.26, 2.05, "pinch", { checkpoint: true, label: "3" }));
      break;
    case 6: // 7. Launchpad (B3 · Double Dyno) — open dyno gap to big match catch jug, then TOP
      dyno = { from: ["start-l", "start-r"], to: "move-0" };
      h.push(hold("move-0", 0, 1.78, "jug", { checkpoint: true, label: "CATCH", match: true, radius: 0.24 }));
      topOffset = 0.32;
      break;
    case 7: // 8. Under the Roof (B4 · Undercling Lip) — inverted SCOOP opposing high lip pinch
      h.push(hold("move-0", -0.3, 1.52, "jug", { checkpoint: true, label: "1" }));
      h.push(hold("move-1", 0.14, 1.21, "jug", { checkpoint: true, label: "SCOOP", direction: v(0, -1), radius: 0.17 }));
      h.push(hold("move-2", 0.29, 1.88, "pinch", { checkpoint: true, label: "LIP" }));
      h.push(hold("move-3", -0.17, 2.16, "jug", { checkpoint: true, label: "4" }));
      break;
    case 8: // 9. Split Decision (B4 · Dual Beta) — Left: 2 fast Crimps; Right: 4-Jug arc with REST
      h.push(hold("move-0", -0.38, 1.48, "crimp", { checkpoint: true, label: "L1" }));
      h.push(hold("move-1", -0.24, 1.92, "crimp", { checkpoint: true, label: "L2" }));
      h.push(hold("move-2", 0.34, 1.36, "jug", { checkpoint: true, label: "R1" }));
      h.push(hold("move-3", 0.42, 1.62, "jug", { checkpoint: true, match: true, label: "REST", radius: 0.19 }));
      h.push(hold("move-4", 0.32, 1.88, "jug", { checkpoint: true, label: "R3" }));
      h.push(hold("move-5", 0.18, 2.12, "jug", { checkpoint: true, label: "R4" }));
      topOffset = 0.28;
      break;
    case 9: // 10. Ricochet (B5 · Rightward Dyno) — offset launch jug + lateral swing dyno across wall
      dyno = { from: ["move-0", "move-0"], to: "move-1", lateral: 1 };
      h.push(hold("move-0", -0.35, 1.44, "jug", { checkpoint: true, label: "LAUNCH", match: true, radius: 0.21 }));
      h.push(hold("move-1", 0.56, 1.83, "jug", { checkpoint: true, label: "CATCH", match: true, radius: 0.24 }));
      topOffset = 0.34;
      break;
    case 10: // 11. Vice Grip (B5 · Leftward Dyno) — mixed crimps & angled sidepull pinches
      h.push(hold("move-0", -0.24, 1.42, "crimp", { checkpoint: true, label: "1" }));
      dyno = { from: ["move-1", "move-1"], to: "move-2", lateral: -1 };
      h.push(hold("move-1", 0.36, 1.65, "jug", { checkpoint: true, label: "LAUNCH", match: true, radius: 0.19 }));
      h.push(hold("move-2", -0.42, 1.83, "jug", { checkpoint: true, label: "CATCH", match: true, radius: 0.20 }));
      h.push(hold("sidepull", -0.22, 2.13, "pinch", { checkpoint: true, label: "PULL", direction: v(-0.65, 0.76) }));
      h.push(hold("move-3", 0.22, 2.29, "crimp", { checkpoint: true, label: "4" }));
      break;
    case 11: // 12. The King Line (B6 · Full Boulder) — pinch start, REST jug, dyno gap, crimp top-out
      dyno = { from: ["move-1", "move-1"], to: "move-2" };
      h.push(hold("move-0", -0.35, 1.4, "pinch", { checkpoint: true, label: "1", radius: 0.15 }));
      h.push(hold("move-1", 0.14, 1.67, "jug", { checkpoint: true, match: true, label: "REST", radius: 0.21 }));
      h.push(hold("move-2", -0.06, 2.23, "jug", { checkpoint: true, match: true, label: "CATCH", radius: 0.24 }));
      h.push(hold("move-3", 0.22, 2.44, "crimp", { checkpoint: true, label: "4" }));
      h.push(hold("move-4", -0.19, 2.68, "crimp", { checkpoint: true, label: "5" }));
      topOffset = 0.28;
      break;
    case 12:
      h.push(hold("knob", 0.18, 1.40, "crimp", { checkpoint: true, label: "1" }),
        hold("buttress", 0.42, 1.67, "jug", { checkpoint: true, label: "2" }),
        hold("edge", 0.09, 1.77, "crimp", { checkpoint: true, label: "3" }),
        hold("exit", -0.29, 1.95, "crimp", { checkpoint: true, label: "4" }));
      break;
    case 13:
      h.push(hold("flake", 0.28, 1.51, "pinch", { checkpoint: true, label: "FLAKE" }),
        hold("down", -0.16, 1.28, "jug", { checkpoint: true, label: "LOW" }),
        hold("rail", -0.49, 1.53, "jug", { checkpoint: true, label: "RAIL" }),
        hold("seam", -0.27, 1.84, "pinch", { checkpoint: true, label: "4" }),
        hold("lip", 0.03, 2.07, "jug", { checkpoint: true, label: "5" }));
      break;
    case 14:
      h.push(hold("left-lip", -0.24, 1.41, "pinch", { checkpoint: true, label: "1", direction: v(0.7, 0.71) }),
        hold("right-lip", 0.26, 1.68, "pinch", { checkpoint: true, label: "2", direction: v(-0.7, 0.71) }),
        hold("wedge", -0.18, 1.91, "jug", { checkpoint: true, label: "WEDGE" }),
        hold("rib", 0.32, 2.18, "pinch", { checkpoint: true, label: "4" }),
        hold("cap", -0.12, 2.44, "pinch", { checkpoint: true, label: "5" }));
      break;
    case 15:
      h.push(hold("edge", -0.15, 1.43, "crimp", { checkpoint: true, label: "1" }),
        hold("thumb", 0.32, 1.67, "pinch", { checkpoint: true, label: "THUMB" }),
        hold("reach", -0.42, 1.79, "crimp", { checkpoint: true, label: "REACH" }),
        hold("bucket", -0.14, 2.08, "jug", { checkpoint: true, label: "BUCKET" }));
      break;
    case 16:
      h.push(hold("corner", -0.31, 1.4, "pinch", { checkpoint: true, label: "1" }),
        hold("edge", -0.03, 1.66, "crimp", { checkpoint: true, label: "2" }),
        hold("seam", -0.26, 1.91, "pinch", { checkpoint: true, label: "3" }),
        hold("shelf", 0.04, 2.15, "jug", { checkpoint: true, label: "4" }),
        hold("out", 0.43, 2.22, "crimp", { checkpoint: true, label: "OUT" }),
        hold("exit", 0.25, 2.48, "jug", { checkpoint: true, label: "6" }));
      break;
    case 17:
      dyno = { from: ["shelf", "shelf"], to: "rail", lateral: 1 };
      h.push(hold("shelf", -0.35, 1.44, "jug", { checkpoint: true, label: "SHELF", match: true, radius: 0.21 }),
        hold("cove", -0.67, 1.69, "jug", { checkpoint: true, label: "1" }),
        hold("lip", -0.53, 2.0, "jug", { checkpoint: true, label: "2" }),
        hold("rest", -0.05, 2.17, "jug", { checkpoint: true, label: "REST", match: true }),
        hold("rim", 0.36, 2.25, "jug", { checkpoint: true, label: "4" }),
        hold("rail", 0.56, 1.83, "jug", { checkpoint: true, label: "DYNO RAIL", match: true, radius: 0.24 }));
      topOffset = 0.14;
      topX = 0.42;
      break;
    case 18:
      handoff = { rail: "rail", lip: "high", recovery: "low" };
      h.push(
        hold("rail", -0.32, 1.42, "jug", { checkpoint: true, label: "RAIL", match: true, matchOffset: 0.17, radius: 0.19 }),
        hold("high", -0.91, 1.85, "jug", { checkpoint: true, label: "HIGH", radius: 0.14 }),
        hold("low", -0.96, 1.51, "jug", { checkpoint: true, label: "LOW", radius: 0.17 }),
      );
      topX = -1.1;
      break;
    case 19:
      h.push(
        hold("sloper", -0.28, 1.43, "sloper", { checkpoint: true, label: "SLOPER", radius: 0.18 }),
        hold("shelf", 0.26, 1.76, "jug", { checkpoint: true, label: "SHELF", radius: 0.195 }),
        hold("edge", 0.58, 1.99, "crimp", { checkpoint: true, label: "EDGE" }),
      );
      topX = 0.55;
      break;
  }
  const topY = Math.max(...h.map((a) => a.p.y)) + topOffset;
  h.push(
    hold("top", topX, topY, "jug", {
      radius: 0.27,
      match: true,
      finish: true,
      label: "TOP",
    }),
  );
  return {
    id: `motion-${String(i + 1).padStart(2, "0")}`,
    sector: i === 17 ? "grotto" : i >= 18 || (i >= 8 && i < 12) ? "alpine" : i < 4 ? "canyon" : i < 8 ? "grotto" : "freerider",
    twoLines: i === 17 || undefined,
    handoff,
    topoBranches: i === 8 ? [
      ["start-l", "move-0", "move-1", "top"],
      ["start-r", "move-2", "move-3", "move-4", "move-5", "top"],
    ] : i === 17 ? [
      ["start-l", "shelf", "cove", "lip", "rest", "rim", "top"],
      ["start-r", "shelf", "rail", "top"],
    ] : handoff ? [
      ["start-l", "rail", "high", "top"],
      ["rail", "low", "top"],
    ] : undefined,
    revision: i === 9 || i === 10 ? 3 : [4, 5, 6, 7, 9, 10, 11].includes(i) ? 2 : 1,
    name,
    subtitle: beats[i],
    hint: hints[i],
    difficulty: difficulties[i],
    holds: h,
    start: ["start-l", "start-r"],
    goal: i >= 12 && i <= 16 ? "circuit" : dyno && i !== 17 ? "flight" : i === 5 ? "cross" : i === 7 ? "undercling" : i === 19 ? "sloper" : "none",
    dyno,
    theme: ["#7ce3c6", "#f3ba77", "#a3bbed"][i % 3],
    fallY: -1.6,
  };
});
export const gripNames: Record<Grip, string> = {
  jug: "Jug",
  crimp: "Crimp",
  pinch: "Pinch",
  sloper: "Sloper",
  release: "Release",
  unknown: "Uncertain",
};
export const gripCues: Record<Grip, string> = {
  jug: "Relaxed fist",
  crimp: "Claw hook · bend finger joints, palm open",
  pinch: "Touch thumb & index tips out in front (beak/O-pinch)",
  sloper: "Hold fingers close together and gently curved",
  release: "Let go · fingers straight and spread",
  unknown: "Hold a clear shape in view",
};


export function holdAction(hold: Hold, assisted = false, curvedSloper = false) {
  if (hold.direction.y < -0.5) return "Undercling · palm up";
  if (hold.kind === "sloper") return curvedSloper ? "Sloper · curved fingers" : "Sloper · Jug fist";
  const grip = gripNames[hold.kind];
  if (Math.abs(hold.direction.x) >= 0.5 && !assisted) return grip + " · palm sideways";
  return grip;
}

/** Ricochet's actual launch and landing, with the approach removed for drills. */
export const ricochetRehearsal: Route = (() => {
  const route = routes.find(route => route.id === "motion-10")!;
  const transfer = route.dyno!;
  return {
    ...route,
    id: "ricochet-rehearsal",
    name: "Ricochet rehearsal",
    subtitle: "Swing right · release · catch",
    hint: "Start on LAUNCH. Swing right, open both hands together, then close into a Jug at CATCH.",
    holds: route.holds.filter(hold => transfer.from.includes(hold.id) || hold.id === transfer.to),
    start: transfer.from,
    rehearsal: true,
  };
})();
