import { expect, it } from "vitest";
import { pilot } from "../scripts/pilot";
import { ricochetRehearsal } from "../src/core/levels";
import { dynoFeedback } from "../src/render/AttemptPrint";

it("starts on the actual launch and completes only on the qualifying landing", () => {
  const sim = pilot(9, { controller: "anchors", route: ricochetRehearsal });
  expect(sim.state).toBe("finished");
  expect(sim.landedRouteDyno).toBe(true);
  const attempt = sim.rehearsalAttempt!;
  expect(attempt.path.length).toBeGreaterThan(5);
  expect(attempt.path[attempt.path.length - 1].x).toBeGreaterThan(attempt.path[0].x);
});

it("suppresses release timing feedback after tracking is interrupted", () => {
  const sim = pilot(9, { controller: "anchors", route: ricochetRehearsal });
  sim.landedRouteDyno = false;
  const attempt = sim.rehearsalAttempt!;
  attempt.charge = 0.5;
  expect(dynoFeedback(sim)).toContain("Build more momentum");
  attempt.trackingInterrupted = true;
  expect(dynoFeedback(sim)).toContain("Hand tracking broke");
});

it("The Undertow clears by both branches and prints the actual moves saved", async () => {
  const { recordLine } = await import("../src/render/AttemptPrint");
  for (const controller of ["anchors", "motors"] as const) {
    const jugs = pilot(17, { controller, skipDyno: true });
    const dyno = pilot(17, { controller, releaseTick: 17 });
    expect(jugs.state).toBe("finished");
    expect(dyno.state).toBe("finished");
    const a = recordLine(jugs);
    const b = recordLine(dyno);
    expect(a.shortcut).toBe(false);
    expect(b.shortcut).toBe(true);
    expect(a.holds).toContain("rest");
    expect(b.holds).toContain("rail");
    expect(a.holds.length).toBeGreaterThan(b.holds.length);
  }
});
