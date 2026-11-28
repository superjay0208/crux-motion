import type { Simulation } from "../core/Simulation";
import type { V } from "../core/math";
import { drawTopo } from "./Topo";

function printFrame(canvas: HTMLCanvasElement, points: V[]) {
  const ctx = canvas.getContext("2d")!;
  const w = canvas.width, h = canvas.height;
  const left = Math.min(...points.map(p => p.x));
  const right = Math.max(...points.map(p => p.x));
  const bottom = Math.min(...points.map(p => p.y));
  const top = Math.max(...points.map(p => p.y));
  const scale = Math.min((w - 76) / Math.max(right - left, 0.1), (h - 54) / Math.max(top - bottom, 0.1));
  const project = (p: V) => ({
    x: w / 2 + (p.x - (right + left) / 2) * scale,
    y: h / 2 - (p.y - (top + bottom) / 2) * scale,
  });
  ctx.fillStyle = "#f9efd7";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#e3d7bc";
  ctx.beginPath();
  for (let x = 0; x < w; x += 24) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
  for (let y = 0; y < h; y += 24) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.stroke();
  return { ctx, project };
}

function strokeLine(ctx: CanvasRenderingContext2D, project: (p: V) => V, points: V[], ink: string) {
  if (!points.length) return;
  ctx.strokeStyle = ctx.fillStyle = ink;
  ctx.lineWidth = 4;
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.beginPath();
  points.map(project).forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.stroke();
  const tip = project(points[points.length - 1]);
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 5, 0, Math.PI * 2);
  ctx.fill();
}

export function printDyno(canvas: HTMLCanvasElement, sim: Simulation) {
  const attempt = sim.rehearsalAttempt;
  const path = attempt?.path.slice(0, sim.landedRouteDyno ? undefined : attempt.closestIndex + 1) ?? [];
  const { ctx, project } = printFrame(canvas, [...sim.route.holds.map(h => h.p), ...path]);
  drawTopo(ctx, sim.route, project, "paper");
  for (const hold of sim.route.holds) {
    const p = project(hold.p);
    ctx.font = "700 14px sans-serif";
    ctx.fillStyle = "#3e4334";
    ctx.textAlign = p.x < canvas.width / 2 ? "left" : "right";
    ctx.fillText(hold.label ?? "", p.x, p.y - 12);
  }
  strokeLine(ctx, project, path, "#a15728");
}

export function dynoFeedback(sim: Simulation) {
  const shot = sim.rehearsalAttempt;
  if (sim.landedRouteDyno) return "You caught the rightward dyno.";
  if (!shot) return "Settle on LAUNCH and swing right before opening both hands.";
  if (shot.trackingInterrupted) return "Hand tracking broke around the release. Bring both hands back into view.";
  if (!shot.simultaneous) return "Open both hands closer together to launch.";
  if (shot.charge < 0.85) return "Build more momentum before opening both hands.";
  if (shot.lateralSpeed < 0.38) return "Carry more speed to the right before you release.";
  if (shot.passedOpen) return "Your hand crossed the catch while open. Close a little earlier.";
  return "The arc ends at your closest approach. Adjust your reach toward CATCH.";
}

export type ClimbedLine = { holds: string[]; shortcut: boolean };
export type LineBook = { jug?: ClimbedLine; dyno?: ClimbedLine };

export function recordLine(sim: Simulation): ClimbedLine {
  // A match stays on the same stone. Every transfer to a different stone
  // counts again, including returning to an earlier hold.
  return {
    holds: sim.catchLine.map(c => c.holdId).filter((id, i, all) => id !== all[i - 1]),
    shortcut: sim.landedRouteDyno,
  };
}

export function printTransfers(canvas: HTMLCanvasElement, sim: Simulation) {
  const { ctx, project } = printFrame(canvas, sim.route.holds.map(h => h.p));
  drawTopo(ctx, sim.route, project, "paper");
  strokeLine(ctx, project, sim.catchLine.map(contact => contact.p), "#6d6959");
  for (const contact of sim.catchLine) {
    const p = project(contact.p);
    ctx.fillStyle = contact.hand === "left" ? "#325c8d" : "#a45127";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 10px "BarlowCondensed", sans-serif';
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff6db";
    ctx.fillText(contact.hand === "left" ? "L" : "R", p.x, p.y + 3);
  }
}

export function printClimbedLines(canvas: HTMLCanvasElement, sim: Simulation, book: LineBook) {
  const { ctx, project } = printFrame(canvas, sim.route.holds.map(h => h.p));
  drawTopo(ctx, sim.route, project, "paper");
  for (const [line, ink] of [[book.jug, "#406a60"], [book.dyno, "#af552b"]] as const) {
    if (!line) continue;
    const points = line.holds.flatMap(id => {
      const hold = sim.route.holds.find(h => h.id === id);
      return hold ? [hold.p] : [];
    });
    strokeLine(ctx, project, points, ink);
  }
}
