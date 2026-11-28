import type { Hold, Route } from "../core/types";
import type { V } from "../core/math";

export const sectors = {
  canyon: { name: "Ember Canyon", art: new URL("./canyon.webp", import.meta.url).href },
  grotto: { name: "Tide Grotto", art: new URL("./grotto.webp", import.meta.url).href },
  freerider: { name: "El Capitan · Freerider", art: new URL("./freerider.webp", import.meta.url).href },
  alpine: { name: "High Divide", art: new URL("./alpine.webp", import.meta.url).href },
} as const;

const outlines = new WeakMap<Route, Hold[][]>();

function linesFor(route: Route) {
  const cached = outlines.get(route);
  if (cached) return cached;
  const main = route.holds.filter(h => h.checkpoint || h.finish);
  const resolve = (ids: string[]) => ids.map(id => route.holds.find(h => h.id === id)!);
  const lines = route.topoBranches?.map(resolve) ?? [
    [...resolve([route.start[0]]), ...main],
    [...resolve([route.start[1]]), ...main.slice(0, 1)],
  ];
  outlines.set(route, lines);
  return lines;
}

// All three renderings use the same route coordinates, including the fork on Split Decision.
export function drawTopo(
  ctx: CanvasRenderingContext2D, route: Route, project: (p: V) => V,
  style: "card" | "paper" | "rock",
) {
  const onPaper = style !== "rock";
  const dot = style === "card" ? 2.35 : 6;
  ctx.save();
  ctx.strokeStyle = onPaper ? "#4d5551" : "rgba(254,243,216,.50)";
  ctx.lineWidth = style === "paper" ? 2.1 : 1.25;
  ctx.lineJoin = "round";
  ctx.setLineDash(onPaper ? [] : [3, 6]);
  ctx.beginPath();
  for (const line of linesFor(route)) {
    line.forEach((hold, i) => {
      const p = project(hold.p);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
  }
  ctx.stroke();
  ctx.setLineDash([]);
  if (onPaper) {
    for (const hold of route.holds) {
      const p = project(hold.p);
      ctx.beginPath();
      if (hold.finish) {
        ctx.rect(p.x - dot * 1.2, p.y - dot, dot * 2.4, dot * 2);
      } else {
        ctx.arc(p.x, p.y, dot, 0, Math.PI * 2);
      }
      ctx.fillStyle = hold.finish ? "#913822" : "#f7e9c9";
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function paintRouteCard(canvas: HTMLCanvasElement, route: Route) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const top = Math.max(...route.holds.map(h => h.p.y));
  const bottom = Math.min(...route.holds.map(h => h.p.y));
  const scale = Math.min(33, 44 / Math.max(1, top - bottom));
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  drawTopo(ctx, route, p => ({ x: 33 + p.x * scale, y: 51 - (p.y - bottom) * scale }), "card");
}
