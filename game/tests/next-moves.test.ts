import { describe, expect, it } from "vitest";
import { pilot } from "../scripts/pilot";
import { routes } from "../src/core/levels";
import { add, clamp, len, mul, sub, v } from "../src/core/math";
import { validateReplay } from "../src/core/replay";
import { cloneInputs, Simulation } from "../src/core/Simulation";
import {
  holdPatch,
  initialInputs,
  type Hand,
  type Inputs,
  type Replay,
} from "../src/core/types";
import { Camera } from "../src/tracking/Camera";
import { observation } from "./fixtures/hands";

const switchback = routes[18];
const granite = routes[19];

function runReplay(sim: Simulation, replay: Replay, to = replay.duration) {
  sim.start();
  let cursor = 0;
  while (sim.tick < to && sim.state === "playing") {
    while (replay.frames[cursor]?.tick <= sim.tick)
      sim.applyReplayFrame(replay.frames[cursor++]);
    sim.step();
  }
}

describe("Switchback", () => {
  for (const controller of ["anchors", "motors"] as const) {
    it(`finishes all three lines using ${controller}`, () => {
      const options = controller === "motors" ? { y: 0.21, settle: 18 } : {};
      for (const handoff of ["swap", "cross", "low"] as const) {
        const sim = pilot(18, { controller, handoff, ...options });
        expect(sim.state).toBe("finished");
        expect(sim.handSwap).toBe(handoff === "cross" ? null : "right");
        expect(sim.visited.has(handoff === "low" ? "low" : "high")).toBe(true);
        if (handoff === "cross") expect(sim.crossed).toBe(true);
        else
          expect(
            sim.catchLine.slice(0, 2).map((c) => [c.hand, c.holdId]),
          ).toEqual([
            ["left", "rail"],
            ["right", "rail"],
          ]);
      }
    });
  }

  for (const rate of [10, 15]) {
    it(`clears the hand-swap and crossover sequences with compact ${rate} Hz camera observations`, () => {
      for (const cross of [false, true]) {
        const sim = new Simulation(switchback, "camera");
        const camera = new Camera({} as HTMLVideoElement);
        const hands = ["left", "right"] as const;
        const neutral = initialInputs();
        const desired = initialInputs();
        const centers = {
          left: sub(sim.rig.hand("left"), sim.rig.shoulder("left")),
          right: sub(sim.rig.hand("right"), sim.rig.shoulder("right")),
        };
        const gain = 2.1;
        camera.calibration.comfortGain = gain;
        neutral.left.target = v(-0.1, 0.15);
        neutral.right.target = v(0.1, 0.15);
        for (const side of hands) desired[side].target = centers[side];
        let sequence = 0;
        const observe = (input: Inputs) =>
          observation(input, ++sequence, (sequence * 1000) / rate);
        for (let n = 0; n < 9; n++) camera.process(observe(neutral));
        camera.recenter(centers);
        camera.onInput = (input) => sim.setInput(input);
        sim.start();
        const step = () => {
          if (sim.tick % (120 / rate) === 0) {
            const raw = cloneInputs(desired);
            for (const side of hands) {
              const target = desired[side].target;
              const mapped = mul(
                target,
                Math.min(1, 0.745 / (len(target) || 1)),
              );
              raw[side].target = add(
                neutral[side].target,
                mul(sub(mapped, centers[side]), 1 / gain),
              );
            }
            const frame = observe(raw);
            expect(
              frame.detections.every((hand) =>
                hand.points.every(
                  (p) => p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98,
                ),
              ),
            ).toBe(true);
            camera.process(frame);
          }
          sim.step();
        };
        for (let n = 0; n < 100; n++) step();
        const moves = cross
          ? ([
              ["rail", "left"],
              ["high", "right"],
              ["top", "left"],
              ["top", "right"],
            ] as const)
          : ([
              ["rail", "left"],
              ["rail", "right"],
              ["high", "left"],
              ["top", "right"],
              ["top", "left"],
            ] as const);
        for (const [id, side] of moves) {
          const hold = switchback.holds.find((h) => h.id === id)!;
          const patch = holdPatch(hold, side).center;
          const other = side === "left" ? "right" : "left";
          for (let t = 0; t < 380 && sim.state === "playing"; t++) {
            const anchor = sim.contacts[other]?.anchor;
            const shoulderOffset = other === "left" ? -0.19 : 0.19;
            const pullX = anchor
              ? clamp((anchor.x - patch.x - shoulderOffset) * 0.7, -0.4, 0.4)
              : 0;
            desired[other].target = v(pullX, 0.29);
            desired[side].target = sub(patch, sim.rig.shoulder(side));
            desired[side].grip = t < 42 ? "release" : "jug";
            step();
            if (sim.contacts[side]?.hold.id === id) break;
          }
          expect(sim.contacts[side]?.hold.id).toBe(id);
          for (let t = 0; t < 28; t++) {
            for (const side of hands)
              if (sim.contacts[side])
                desired[side].target = v(side === "left" ? -0.09 : 0.09, 0.39);
            step();
          }
        }
        for (let t = 0; t < 80 && sim.state === "playing"; t++) step();
        expect(sim.state).toBe("finished");
        expect(sim.handSwap).toBe(cross ? null : "right");
        if (cross) expect(sim.crossed).toBe(true);
      }
    });
  }

  it("records the same exchange leftward and rightward", () => {
    const source = pilot(18, { controller: "anchors" }).replay();
    const mirror = structuredClone(switchback);
    for (const hold of mirror.holds) hold.p.x *= -1;
    mirror.start.reverse();
    const flip = (input: Inputs[Hand]) => ({
      ...input,
      bend: -input.bend,
      target: v(-input.target.x, input.target.y),
    });
    const replay = {
      ...source,
      frames: source.frames.map((frame) => ({
        ...frame,
        input: { left: flip(frame.input.right), right: flip(frame.input.left) },
      })),
    };
    const sim = new Simulation(mirror, "practice", "anchors");
    runReplay(sim, replay);
    expect(sim.handSwap).toBe("left");
    expect(sim.state).toBe("finished");
  });

  it("requires a visible grip on the receiving patch and a hand that stays behind", () => {
    const source = pilot(18, { controller: "anchors" });
    const match = source.events.find(
      (e) => e.kind === "catch" && e.hand === "right" && e.holdId === "rail",
    )!;
    const sim = new Simulation(switchback, "camera", "anchors");
    runReplay(sim, source.replay(), match.tick - 1);
    const input = cloneInputs(sim.input);
    input.right.grip = "jug";
    input.right.ready = true;
    input.right.gripObserved = false;
    const rail = switchback.holds.find((h) => h.id === "rail")!;
    const reach = () => {
      input.right.target = sub(
        holdPatch(rail, "right").center,
        sim.rig.shoulder("right"),
      );
      sim.setInput(input);
      sim.step();
    };
    for (let n = 0; n < 20; n++) reach();
    expect(sim.contacts.left?.hold.id).toBe("rail");
    expect(sim.contacts.right).toBeNull();
    input.right.gripObserved = true;
    for (let n = 0; n < 20; n++) reach();
    expect(sim.contacts.right?.hold.id).toBe("rail");
    for (const hand of ["left", "right"] as const) {
      input[hand].grip = "release";
      input[hand].ready = false;
    }
    sim.setInput(input);
    sim.step();
    expect(sim.handSwap).toBeNull();
    expect(sim.contacts.left).toBeNull();
    expect(sim.contacts.right).toBeNull();
  });

  it("credits a supported crest catch on the live route and replays it", () => {
    const sim = pilot(18, { controller: "anchors", handoff: "deadpoint" });
    expect(sim.state).toBe("finished");
    expect(sim.deadpoints).toBe(1);
    expect(sim.flew).toBe(false);
    expect(sim.events.find((e) => e.deadpoint)?.holdId).toBe("high");
    expect(
      pilot(18, { controller: "anchors", handoff: "swap" }).deadpoints,
    ).toBe(0);
    const copy = new Simulation(switchback, "review", "anchors");
    runReplay(copy, validateReplay(sim.replay()));
    expect(copy.summary()).toEqual(sim.summary());
  });

  for (const interruption of ["occlusion", "pause"] as const) {
    it(`keeps the physical catch and clears the crest history after ${interruption}`, () => {
      const source = pilot(18, { controller: "anchors", handoff: "deadpoint" });
      const catchTick = source.events.find((e) => e.deadpoint)!.tick;
      const pristine = source.replay();
      const sim = new Simulation(switchback, "camera", "anchors");
      sim.start();
      let cursor = 0;
      let frame = pristine.frames[0];
      while (sim.tick < pristine.duration && sim.state === "playing") {
        while (pristine.frames[cursor]?.tick <= sim.tick)
          frame = pristine.frames[cursor++];
        const input = cloneInputs(frame.input);
        if (sim.tick === catchTick - 5) {
          if (interruption === "occlusion") input.left.gripObserved = false;
          else {
            sim.pause("Recenter hands");
            sim.start();
          }
        }
        sim.setInput(input);
        sim.step();
      }
      expect(sim.deadpoints).toBe(0);
      expect(sim.state).toBe("finished");
      const copy = new Simulation(switchback, "review", "anchors");
      runReplay(copy, validateReplay(sim.replay()));
      expect(copy.summary()).toEqual(sim.summary());
    });
  }
});

describe("Granite Lip", () => {
  for (const curvedSloper of [false, true]) {
    it(`clears with the ${curvedSloper ? "curved" : "Jug"} Sloper grip and stores it in the replay`, () => {
      const solved = pilot(19, { controller: "anchors", curvedSloper });
      expect(solved.state).toBe("finished");
      expect(solved.visited.has("sloper")).toBe(true);
      const replay = validateReplay(solved.replay());
      const copy = new Simulation(granite, "review", "anchors");
      copy.curvedSloper = !!replay.curvedSloper;
      runReplay(copy, replay);
      expect(copy.summary()).toEqual(solved.summary());
      const wrongGrip = new Simulation(granite, "review", "anchors");
      wrongGrip.curvedSloper = !replay.curvedSloper;
      runReplay(wrongGrip, replay);
      expect(wrongGrip.visited.has("sloper")).toBe(false);
      expect(wrongGrip.state).not.toBe("finished");
    });
  }

  it("warns before slipping, lets the player recover, and peels after sustained sideways pull", () => {
    const source = pilot(19, { controller: "anchors" });
    const catchTick = source.events.find(
      (e) => e.kind === "catch" && e.holdId === "sloper",
    )!.tick;
    const sim = new Simulation(granite, "camera", "anchors");
    runReplay(sim, source.replay(), catchTick);
    const input = cloneInputs(sim.input);
    const holdFor = (ticks: number, x: number, y: number) => {
      input.left.target = v(x, y);
      for (let t = 0; t < ticks; t++) {
        sim.setInput(input);
        sim.step();
      }
    };
    holdFor(30, 0, 0.3);
    input.right.grip = "release";
    input.right.ready = false;
    for (let t = 0; t <= 70; t++) {
      const sweep = Math.min(1, t / 38);
      holdFor(1, -0.5 * sweep, 0.3 - 0.16 * sweep);
    }
    expect(sim.contacts.left?.sloperWarning).toBe(-1);
    expect(sim.contacts.left?.sloperTime).toBeGreaterThan(0);
    for (let t = 0; t <= 75; t++) {
      const sweep = Math.max(0, 1 - t / 25);
      holdFor(1, -0.5 * sweep, 0.3 - 0.16 * sweep);
    }
    expect(sim.contacts.left?.hold.id).toBe("sloper");
    expect(sim.contacts.left?.sloperWarning).toBeUndefined();
    holdFor(100, -0.7, 0.2);
    expect(
      sim.events.some(
        (e) =>
          e.kind === "slip" && e.message === "Pulled sideways off the Sloper",
      ),
    ).toBe(true);
  });

  for (const side of ["left", "right"] as const) {
    it(`distinguishes curved fingers, occlusion and deliberate release on the ${side} hand`, () => {
      const camera = new Camera({} as HTMLVideoElement);
      const input = initialInputs();
      let sequence = 0;
      const send = () =>
        camera.process(observation(input, ++sequence, sequence * 67));
      send();
      input[side].grip = "sloper";
      send();
      send();
      expect(camera.grips[side]).toBe("release");
      camera.curvedSloper = true;
      send();
      send();
      expect(camera.grips[side]).toBe("sloper");
      expect(camera.currentInput![side].gripObserved).toBe(true);
      const missing = observation(input, ++sequence, sequence * 67);
      missing.detections = missing.detections.filter((d) => d.label !== side);
      camera.process(missing);
      expect(camera.currentInput![side].gripObserved).toBe(false);
      expect(camera.grips[side]).toBe("sloper");
      input[side].grip = "release";
      send();
      expect(camera.grips[side]).toBe("release");
      expect(camera.currentInput![side].gripObserved).toBe(true);
    });
  }
});
