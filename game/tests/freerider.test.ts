import { expect, it } from "vitest";
import { routes } from "../src/core/levels";
import { Simulation } from "../src/core/Simulation";

it("keeps a skipped Freerider hold on the objective even after touching TOP", () => {
  const chapter = routes.filter(r => r.sector === "freerider");
  expect(chapter).toHaveLength(5);
  for (const route of chapter) {
    const sim = new Simulation(route);
    sim.start();
    const holds = route.holds.filter(h => h.checkpoint);
    const skipped = holds[1];
    for (const hold of holds) if (hold !== skipped) sim.visited.add(hold.id);
    sim.visited.add("top");
    expect(sim.objectiveMet).toBe(false);
    expect(sim.nextHold).toBe(skipped);
    sim.visited.add(skipped.id);
    expect(sim.objectiveMet).toBe(true);
    expect(sim.nextHold?.finish).toBe(true);
  }
});
