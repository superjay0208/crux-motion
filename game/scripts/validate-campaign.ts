import { mkdir, writeFile } from "node:fs/promises";
import { pilot, type PilotOptions } from "./pilot";
import { routes } from "../src/core/levels";
import { Simulation } from "../src/core/Simulation";
const motorConfigs: PilotOptions[] = [
  {},                           // 1 Warmup Buckets
  {},                           // 2 Campus Rungs
  {},                           // 3 Razor Edges
  { y: 0.3, settle: 25 },       // 4 Twin Fins
  {},                           // 5 Pendulum Traverse
  { y: 0.35, offset: 0.8, settle: 0 }, // 6 Cross-Body
  {},                           // 7 Launchpad
  {},                           // 8 Under the Roof
  {},                           // 9 Split Decision
  {},                           // 10 Ricochet
  {},                           // 11 Vice Grip
  {},                           // 12 The King Line
  { y: 0.32, offset: 0.5, settle: 0 }, // Freeblast return traverse
  { y: 0.26, offset: 1, settle: 0 },   // Hollow Flake downclimb
  { y: 0.26, offset: 0, settle: 30 },  // Monster Offwidth sidepulls
];
const anchorConfigs: PilotOptions[] = [
  {},                           // 1 Warmup Buckets
  {},                           // 2 Campus Rungs
  {},                           // 3 Razor Edges
  {},                           // 4 Twin Fins
  {},                           // 5 Pendulum Traverse
  {},                           // 6 Cross-Body
  {},                           // 7 Launchpad
  {},                           // 8 Under the Roof
  {},                           // 9 Split Decision
  {},                           // 10 Ricochet
  {},                           // 11 Vice Grip
  {},                           // 12 The King Line
];
await mkdir("../validation/solutions", { recursive: true });
await mkdir("public/solutions", { recursive: true });
for (const controller of ["motors", "anchors"] as const) {
  const configs = (controller === "anchors" ? anchorConfigs : motorConfigs).map(
    (c) => ({ ...c, controller }),
  );
  const results = [];
  for (let i = 0; i < routes.length; i++) {
    const route = routes[i];
    const newMotorRoute = controller === "motors" && (route.handoff || route.goal === "sloper");
    const config = configs[i] ?? {
      controller,
      ...(route.twoLines ? { skipDyno: true } : {}),
      ...(newMotorRoute ? { y: 0.21, settle: 18 } : {}),
      ...(controller === "anchors" && route.handoff ? { handoff: "deadpoint" as const } : {}),
    };
    const s = pilot(i, config);
    if (s.state !== "finished")
      throw new Error(
        `Route ${i + 1} pilot ${s.state}: ${JSON.stringify(s.summary())}`,
      );
    const replay = s.replay(),
      fresh = new Simulation(routes[i], "scripted practice", controller);
    fresh.start();
    let k = 0;
    for (let t = 0; t < replay.duration; t++) {
      while (replay.frames[k]?.tick <= t)
        fresh.applyReplayFrame(replay.frames[k++]);
      fresh.step();
    }
    if (JSON.stringify(fresh.summary()) !== JSON.stringify(s.summary()))
      throw new Error(`Route ${i + 1} fresh replay diverged`);
    if (controller === "anchors")
      await writeFile(
        `../validation/solutions/${routes[i].id}.json`,
        JSON.stringify(replay),
      );
    if (controller === "anchors")
      await writeFile(
        `public/solutions/${routes[i].id}.json`,
        JSON.stringify(replay),
      );
    const result = {
      route: routes[i].id,
      name: routes[i].name,
      pass: true,
      freshReplay: true,
      ticks: s.tick,
      seconds: s.time,
      catches: s.catchCount,
      crossed: s.crossed,
      flew: s.flew,
      landedRouteDyno: s.landedRouteDyno,
      longestFlight: s.longestFlight,
      undercling: s.undercling,
      ...(route.handoff ? { handSwap: s.handSwap, deadpoints: s.deadpoints } : {}),
      remainingReserve: s.reserve,
      overallReserve: s.energy,
      config,
      controller,
    };
    results.push(result);
    console.log(
      `PASS ${controller} ${i + 1}. ${routes[i].name} · ${s.tick} ticks · fresh replay identical`,
    );
  }
  await writeFile(
    controller === "anchors"
      ? "../validation/campaign-results.json"
      : "../validation/motor-campaign-results.json",
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        kind: "synthetic semantic controls through real physics; not real-camera validation",
        results,
      },
      null,
      2,
    ),
  );
}
