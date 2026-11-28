import { describe, expect, it } from "vitest";
import { pilot } from "../scripts/pilot";
import { routes } from "../src/core/levels";
import { Simulation } from "../src/core/Simulation";

describe("marked dyno routes", () => {
  for (const i of [6, 9, 11]) {
    it(`${routes[i].name} requires the marked transfer even after an ordinary top match`, () => {
      const s = pilot(i, { controller: "anchors", skipDyno: true });
      expect(s.contacts.left?.hold.finish && s.contacts.right?.hold.finish).toBe(true);
      expect(s.state).toBe("playing");
      expect(s.landedRouteDyno).toBe(false);
      expect(s.finishDwell).toBe(0);
      const qualified = pilot(i, { controller: "anchors" });
      expect(qualified.landedRouteDyno).toBe(true);
      expect(qualified.state).toBe("finished");
    });
  }
  for (const i of [9, 10]) {
    it(`${routes[i].name} requires momentum toward the landing`, () => {
      const live = pilot(i, {controller: "anchors"});
      expect(live.state).toBe("finished");
      const replay = live.replay();
      const reversed = structuredClone(routes[i]);
      reversed.dyno!.lateral = reversed.dyno!.lateral === 1 ? -1 : 1;
      const sim = new Simulation(reversed, "review", "anchors");
      sim.start();
      let frame = 0;
      while (sim.tick < replay.duration && sim.state === "playing") {
        if (replay.frames[frame]?.tick === sim.tick) sim.setInput(replay.frames[frame++].input);
        sim.step();
      }
      expect(sim.flew).toBe(true);
      expect(sim.landedRouteDyno).toBe(false);
      expect(sim.state).toBe("playing");
    });
  }
  it("a good dyno from a different launch cannot qualify the marked transfer", () => {
    const replay = pilot(9, {controller: "anchors"}).replay();
    const route = structuredClone(routes[9]);
    route.dyno!.from = route.start;
    const s = new Simulation(route, "review", "anchors");
    s.start();
    let frame = 0;
    while(s.tick < replay.duration && s.state === "playing"){
      if(replay.frames[frame]?.tick === s.tick) s.setInput(replay.frames[frame++].input);
      s.step();
    }
    expect(s.flew).toBe(true);
    expect(s.landedRouteDyno).toBe(false);
    expect(s.state).toBe("playing");
  });
});

describe("live hold guidance", () => {
  it("follows the jug branch to TOP after the first right-hand choice", () => {
    const replay = pilot(8, { controller: "anchors" }).replay();
    const sim = new Simulation(routes[8], "review", "anchors");
    sim.start();
    let frame = 0;
    const cues = new Set<string>();
    while (sim.state === "playing" && sim.tick < replay.duration) {
      if (replay.frames[frame]?.tick === sim.tick) sim.setInput(replay.frames[frame++].input);
      sim.step();
      if (sim.visited.has("move-2")) cues.add(sim.nextHold!.id);
    }
    expect([...cues]).toEqual(["move-3", "move-4", "move-5", "top"]);
  });

  it("reports the palm correction when a Pinch reaches the first offwidth sidepull", () => {
    const replay = pilot(14, { controller: "anchors" }).replay();
    const sim = new Simulation(routes[14], "review", "anchors");
    sim.start();
    let frame = 0;
    while (!sim.catchFeedback && sim.tick < replay.duration && sim.state === "playing") {
      if (replay.frames[frame]?.tick === sim.tick) {
        const input = structuredClone(replay.frames[frame++].input);
        input.left.orientation = input.right.orientation = "up";
        sim.setInput(input);
      }
      sim.step();
    }
    expect(sim.catchFeedback?.message).toContain("palm sideways");
    expect(sim.visited.has("left-lip")).toBe(false);
  });
});
