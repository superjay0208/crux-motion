import type { Simulation } from "../core/Simulation";
import {
  hands,
  holdPatch,
  type Hold,
  type Hand,
  type Grip,
  type SimEvent,
  type ImpactKind,
} from "../core/types";
import { v, add, sub, mul, clamp, dist, ik, type V } from "../core/math";
import { holdAction } from "../core/levels";
import { FollowCamera } from "./FollowCamera";
import { drawTopo, sectors } from "./Topo";

function sprite(url: URL) {
  const image = new Image();
  image.src = url.href;
  return image;
}
const prints = {
  jug: sprite(new URL("./jug.webp", import.meta.url)),
  crimp: sprite(new URL("./crimp.webp", import.meta.url)),
  pinch: sprite(new URL("./pinch.webp", import.meta.url)),
  top: sprite(new URL("./top.webp", import.meta.url)),
  limbs: sprite(new URL("./limbs.webp", import.meta.url)),
  climber: sprite(new URL("./climber.webp", import.meta.url)),
};

const WRIST_TAPE: Record<Hand, string> = {
  left: "#4d8ef7",
  right: "#f2a93b",
};

// Small foreground features sit in the same world plane as the holds. Each
// cut is traced in metres so the crack stays registered as the camera follows.
const graniteCuts: Record<string, Path2D> = Object.fromEntries(Object.entries({
  "motion-13": "M -.65 1.24 l .45 .09 .39 .11 -.31 -.05 Z M -.10 1.73 l .37 .09 .24 .01 -.30 -.05 Z M -.51 1.89 l .24 .09 .18 .01 -.27 -.05 Z",
  "motion-14": "M -.64 .88 l .12 .59 .17 .18 .25 .05 .38 -.23 -.55 .12 -.14 -.18 Z",
  "motion-15": "M -.04 .73 L -.12 1.15 -.18 1.43 -.12 1.64 -.19 1.92 -.09 2.18 -.14 2.44 -.03 2.91 .10 3.19 .01 2.78 .10 2.45 .22 2.19 .13 1.96 .20 1.68 .09 1.43 .07 1.14 Z",
  "motion-16": "M -.53 1.70 l .18 .10 .18 .01 -.17 -.04 Z M .43 1.31 l -.07 .35 -.09 .12 .04 -.22 Z M -.31 2.01 l .24 .10 .18 -.02 -.24 -.02 Z",
  "motion-18": "M -.95 1.35 L -.77 1.68 -.64 1.93 -.35 2.14 .1 2.24 .69 2.43 .77 2.52 .03 2.41 -.44 2.29 -.71 2.05 -.91 1.71 Z",
  "motion-19": "M .38 1.17 L .15 1.27 -.52 1.34 -.78 1.50 -1.19 1.92 -1.32 2.31 -1.14 2.14 -.90 1.94 -.70 1.68 -.42 1.46 .14 1.34 Z",
  "motion-20": "M -.63 1.14 L -.50 1.43 -.19 1.56 .12 1.60 .42 1.81 .73 2.10 .76 2.27 .57 2.05 .26 1.89 .03 1.76 -.30 1.63 -.59 1.48 Z",
  "motion-17": "M -.46 .70 L -.31 1.38 -.12 1.66 -.25 1.92 -.05 2.16 .25 2.19 .45 2.26 .14 2.16 -.10 2.12 -.31 1.94 -.19 1.64 -.37 1.38 Z",
}).map(([id, d]) => [id, new Path2D(d)]));

const SLOPER_FACE = new Path2D("M -1.07 .21 Q -.97 -.18 -.56 -.50 Q -.24 -.74 .22 -.61 Q .72 -.62 .99 -.19 L 1.09 .18 Q .89 .45 .43 .51 Q -.17 .59 -.75 .39 Z");
const SLOPER_LIP = new Path2D("M -.82 -.08 Q -.57 -.49 -.16 -.48 Q .32 -.53 .76 -.22 L .54 -.23 Q .08 -.38 -.38 -.29 Z");

/** World-space architectural plywood wall volumes (triangles around an apex). */
const WALL_VOLUMES: {
  apex: V;
  pts: V[];
  tones: string[];
}[] = [
  {
    apex: { x: -1.12, y: 0.92 },
    pts: [
      { x: -1.95, y: 1.65 },
      { x: -0.42, y: 1.48 },
      { x: -0.52, y: 0.18 },
      { x: -1.78, y: 0.05 },
    ],
    tones: ["#322c27", "#292420", "#1f1b18", "#2c2723"],
  },
  {
    apex: { x: 1.18, y: 1.55 },
    pts: [
      { x: 0.44, y: 2.32 },
      { x: 1.96, y: 2.12 },
      { x: 1.82, y: 0.72 },
      { x: 0.56, y: 0.88 },
    ],
    tones: ["#332d28", "#27221e", "#1e1a17", "#2d2723"],
  },
  {
    apex: { x: -0.22, y: 2.95 },
    pts: [
      { x: -1.28, y: 3.75 },
      { x: 0.78, y: 3.62 },
      { x: 0.52, y: 2.28 },
      { x: -1.02, y: 2.35 },
    ],
    tones: ["#322c27", "#28231f", "#211d1a", "#2b2622"],
  },
];

export class Renderer {
  ctx: CanvasRenderingContext2D;
  w = 1;
  h = 1;
  scale = 1;
  origin = v();
  reduced =
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  dynoFocus = 0;
  catchCues = true;
  impactFrame: {
    timer: number;
    duration: number;
    kind: ImpactKind;
    p: V;
    dir: V;
  } | null = null;
  private particles: {
    p: V;
    vel: V;
    life: number;
    color: string;
    size?: number;
  }[] = [];
  private callouts: {
    p: V;
    text: string;
    age: number;
    duration: number;
    color: string;
    accent: string;
    bg: string;
    emphasis: boolean;
  }[] = [];
  private strainTick = { left: -1, right: -1 };
  private restTick = { left: -1, right: -1 };
  private seen = 0;
  private trail: V[] = [];
  private readonly plates = new Map<string, HTMLImageElement>();
  private topoTime = 0;
  private bgGradient: CanvasGradient | null = null;
  private spotGradient: CanvasGradient | null = null;
  private bgW = 0;
  private bgH = 0;
  readonly view = new FollowCamera();

  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
  }

  toScreen(p: V) {
    return v(
      this.origin.x + p.x * this.scale,
      this.origin.y - p.y * this.scale,
    );
  }

  toWorld(p: V) {
    return v(
      (p.x - this.origin.x) / this.scale,
      (this.origin.y - p.y) / this.scale,
    );
  }

  resize() {
    const r = this.canvas.getBoundingClientRect(),
      dpr = Math.min(devicePixelRatio || 1, 2);
    if (this.w !== r.width || this.h !== r.height) {
      this.bgGradient = null;
      this.spotGradient = null;
    }
    this.w = r.width;
    this.h = r.height;
    if (
      this.canvas.width !== Math.round(r.width * dpr) ||
      this.canvas.height !== Math.round(r.height * dpr)
    ) {
      this.canvas.width = Math.round(r.width * dpr);
      this.canvas.height = Math.round(r.height * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  reset() {
    this.topoTime = 0;
    this.view.reset();
    this.dynoFocus = 0;
    this.impactFrame = null;
    this.particles = [];
    this.callouts = [];
    this.strainTick = { left: -1, right: -1 };
    this.restTick = { left: -1, right: -1 };
    this.seen = 0;
    this.trail = [];
  }

  render(
    s: Simulation,
    selected: Hand = "left",
    showIntent = true,
    dt = 1 / 60,
  ) {
    this.resize();
    const ctx = this.ctx;
    const nextHold = s.nextHold;
    this.view.reduced = this.reduced;
    this.view.update(
      this.w,
      this.h,
      s.rig.torso.getPosition(),
      nextHold?.p,
      dt,
      s.rig.velocity(),
    );
    this.scale = this.view.scale;
    this.origin = this.view.origin;

    if (this.impactFrame) {
      this.impactFrame.timer -= dt;
      const elapsed = this.impactFrame.duration - this.impactFrame.timer;
      if (elapsed >= Math.max(this.impactFrame.duration, 0.11)) {
        this.impactFrame = null;
      }
    }
    for (const e of s.events) {
      if (e.id > this.seen) {
        this.seen = e.id;
        this.effect(e, s);
      }
    }

    if (!this.reduced && s.state === "playing") {
      const restingFn = (s as unknown as { resting?: (side: Hand) => boolean }).resting;
      if (typeof restingFn === "function") {
        for (const side of hands) {
          if (
            restingFn.call(s, side) &&
            s.tick !== this.restTick[side] &&
            s.tick % 10 === (side === "left" ? 0 : 5)
          ) {
            this.restTick[side] = s.tick;
            const fromBag = ((s.tick / 10) | 0) % 2 === 0;
            const bagPos = s.rig.torso.getWorldPoint(v(-0.04, -0.18));
            const src = fromBag ? bagPos : s.rig.hand(side);
            const driftX = (((s.tick * 13 + (side === "left" ? 2 : 7)) % 9) - 4) * 0.025;
            this.particles.push({
              p: add(src, v(driftX * 0.3, -0.015)),
              vel: v(driftX, 0.12),
              life: 0.46,
              color: "#f5efe4",
              size: 2.2,
            });
          }
        }
      }
    }

    ctx.clearRect(0, 0, this.w, this.h);

    // 1. Cached warm charcoal-limestone / smoked-plywood base gradient
    if (!this.bgGradient || !this.spotGradient || this.bgW !== this.w || this.bgH !== this.h) {
      const bg = ctx.createLinearGradient(0, 0, this.w * 0.35, this.h);
      bg.addColorStop(0, "#292421");
      bg.addColorStop(0.45, "#221e1b");
      bg.addColorStop(1, "#191614");
      this.bgGradient = bg;

      const spot = ctx.createRadialGradient(
        this.w * 0.46,
        -this.h * 0.08,
        this.w * 0.04,
        this.w * 0.5,
        this.h * 0.25,
        Math.max(this.w, this.h) * 0.88,
      );
      spot.addColorStop(0, "rgba(255, 232, 195, 0.11)");
      spot.addColorStop(0.45, "rgba(235, 168, 72, 0.035)");
      spot.addColorStop(1, "rgba(20, 17, 15, 0)");
      this.spotGradient = spot;

      this.bgW = this.w;
      this.bgH = this.h;
    }
    ctx.fillStyle = this.bgGradient;
    ctx.fillRect(0, 0, this.w, this.h);

    let kickX = 0,
      kickY = 0;
    if (!this.reduced && this.impactFrame) {
      const imp = this.impactFrame;
      const elapsed = clamp(imp.duration - imp.timer, 0, 0.11);
      if (elapsed < 0.11) {
        const decay = (1 - elapsed / 0.11) ** 2;
        const basePx =
          imp.kind === "apex" || imp.kind === "finish"
            ? 5.8
            : imp.kind === "dyno"
              ? 5.0
              : 4.2;
        const mag = basePx * decay;
        kickX = imp.dir.x * mag;
        kickY = -imp.dir.y * mag;
      }
    }

    ctx.save();
    if (kickX !== 0 || kickY !== 0) {
      ctx.translate(kickX, kickY);
    }

    const illustrated = this.drawLandscape(s);
    if (!illustrated) {
      this.drawWallArchitecture();
      ctx.fillStyle = this.spotGradient!;
      ctx.fillRect(-8, -8, this.w + 16, this.h + 16);
    }
    const cut = graniteCuts[s.route.id];
    if (cut) {
      ctx.save();
      ctx.translate(this.origin.x, this.origin.y);
      ctx.scale(this.scale, -this.scale);
      ctx.fillStyle = "rgba(24,36,49,.40)";
      ctx.strokeStyle = s.route.id === "motion-14"
        ? "rgba(255,215,141,.63)" : "rgba(226,204,159,.32)";
      ctx.lineWidth = 1 / this.scale;
      ctx.fill(cut);
      ctx.stroke(cut);
      ctx.restore();
    }
    drawTopo(ctx, s.route, p => this.toScreen(p), "rock");

    // 5. Printed stone holds
    for (const hold of s.route.holds) {
      this.hold(
        hold,
        s.visited.has(hold.id),
        hands.some((side) => s.contacts[side]?.hold.id === hold.id),
        s,
        showIntent,
      );
    }

    // 6. Next target topo ring
    if (showIntent && s.state !== "finished" && nextHold) {
      const p = this.toScreen(nextHold.p),
        r = (nextHold.radius + (nextHold.matchOffset ?? 0) * 0.65 + 0.072) * this.scale;
      ctx.strokeStyle = "rgba(244, 239, 230, 0.68)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Place the target caption beside the stone, clear of the route above it.
      const action = nextHold.finish ? "MATCH TOP" : "NEXT";
      const caption = action + "  /  " + holdAction(nextHold, s.assisted, s.curvedSloper).toUpperCase();
      ctx.font = '700 12px "BarlowCondensed", sans-serif';
      const width = Math.ceil(ctx.measureText(caption).width) + 14;
      const right = p.x + r + 10;
      const left = p.x - r - 10 - width;
      const useRight = left < 6 || (p.x >= this.w / 2 && right + width <= this.w - 6);
      const x = clamp(useRight ? right : left, 6, this.w - width - 6);
      const y = clamp(p.y - 11, 38, this.h - 48);
      ctx.beginPath();
      ctx.moveTo(p.x + (useRight ? r : -r), p.y);
      ctx.lineTo(useRight ? x : x + width, y + 10);
      ctx.strokeStyle = "#dfcfab";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#303d36";
      ctx.fillRect(x, y, width, 20);
      ctx.fillStyle = "#e5bc78";
      ctx.fillRect(useRight ? x : x + width - 2, y, 2, 20);
      ctx.fillStyle = "#fff3d6";
      ctx.textAlign = "center";
      ctx.fillText(caption, x + width / 2, y + 14);
    }

    // 7. Airborne COM chalk/momentum trail
    if (s.tick % 3 === 0) {
      this.trail.push({ ...s.rig.com() });
      if (this.trail.length > 24) this.trail.shift();
    }
    if (!this.reduced && s.flight > 0) {
      const dynoAir = !!(s as unknown as { dynoLaunch?: boolean }).dynoLaunch;
      ctx.strokeStyle = dynoAir
        ? "rgba(240, 168, 48, 0.42)"
        : "rgba(244, 239, 230, 0.22)";
      ctx.lineWidth = dynoAir ? 4 : 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      this.trail.forEach((p, i) => {
        const q = this.toScreen(p);
        i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y);
      });
      ctx.stroke();
    }

    // 8. Dyno ballistic preview, anatomical climber & diegetic stamina
    this.drawDynoPreview(s, showIntent);
    this.body(s, selected, showIntent);

    if (!this.reduced && this.impactFrame && this.impactFrame.timer > 0) {
      this.drawImpactOverlay(this.impactFrame);
    }

    // 9. Chalk & strain particles
    if (!this.reduced) {
      for (const p of this.particles) {
        p.life -= dt;
        p.vel.y -= dt * 0.85;
        p.p = add(p.p, mul(p.vel, dt));
        const q = this.toScreen(p.p);
        const sz = p.size ?? 2.5;
        ctx.globalAlpha = clamp(p.life * 1.35, 0, 1);
        ctx.fillStyle = p.color;
        ctx.fillRect(q.x - sz * 0.5, q.y - sz * 0.5, sz, sz);
      }
      ctx.globalAlpha = 1;
      this.particles = this.particles.filter((p) => p.life > 0);
      if (this.particles.length > 180) {
        this.particles = this.particles.slice(-180);
      }
    }

    // 10. Tactile callout pills
    if (this.callouts.length) {
      ctx.save();
      for (const item of this.callouts) {
        item.age += dt;
        const alpha =
          clamp(item.age / 0.06, 0, 1) *
          clamp((item.duration - item.age) / 0.3, 0, 1);
        if (alpha <= 0.01) continue;
        const q = this.toScreen(item.p),
          rise = this.reduced ? 0 : (item.age / item.duration) * 22,
          pop =
            !this.reduced && item.emphasis
              ? 1 + 0.14 * Math.exp(-item.age * 20)
              : 1,
          cy = q.y - 32 - rise;
        ctx.save();
        ctx.translate(q.x, cy);
        if (pop !== 1) ctx.scale(pop, pop);
        ctx.globalAlpha = alpha;
        ctx.font = item.emphasis
          ? '700 11.5px "BarlowCondensed", "Fredoka", sans-serif'
          : '600 10.5px "Fredoka", sans-serif';
        const padX = item.emphasis ? 12 : 9,
          pillH = item.emphasis ? 22 : 20,
          tw = ctx.measureText(item.text).width + padX * 2;
        ctx.fillStyle = item.emphasis ? "#ebdbb8" : "#303438";
        ctx.beginPath();
        ctx.moveTo(-tw/2, -pillH/2 + 2);
        ctx.lineTo(tw/2, -pillH/2);
        ctx.lineTo(tw/2 - 3, pillH/2 - 1);
        ctx.lineTo(-tw/2 + 2, pillH/2);
        ctx.fill();
        ctx.fillStyle = item.emphasis ? "#422e31" : "#f2e5c8";
        ctx.textAlign = "center";
        ctx.fillText(item.text, 0, 3.8);
        ctx.restore();
      }
      ctx.restore();
      this.callouts = this.callouts.filter((item) => item.age < item.duration);
    }

    // 11. Thick stitched bouldering crash-pad mat at floor y = -1.12
    const floor = this.toScreen(v(0, -1.12));
    if (!illustrated && floor.y < this.h + 8) {
      const matH = Math.max(24, this.h - floor.y + 18);
      // Drop shadow onto floor base
      ctx.fillStyle = "rgba(10, 8, 7, 0.5)";
      ctx.fillRect(-10, floor.y - 4, this.w + 20, 5);
      // Slate-charcoal heavy canvas crash-pad top body
      ctx.fillStyle = "#2c353d";
      ctx.fillRect(-10, floor.y, this.w + 20, matH);
      // Deeper lower vinyl skirt
      ctx.fillStyle = "#222a31";
      ctx.fillRect(-10, floor.y + 18, this.w + 20, Math.max(0, matH - 18));
      // Saffron & terracotta gym mat edge binding stripe
      ctx.fillStyle = "#eb9c28";
      ctx.fillRect(-10, floor.y, this.w + 20, 4);
      ctx.fillStyle = "#d96b43";
      ctx.fillRect(-10, floor.y + 4, this.w + 20, 3);
      // Vertical crash-pad seam joints scrolling with world X
      ctx.strokeStyle = "rgba(12, 15, 18, 0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let mx = -3.6; mx <= 3.6; mx += 1.2) {
        const sx = this.toScreen(v(mx, -1.12)).x;
        ctx.moveTo(sx, floor.y + 7);
        ctx.lineTo(sx, floor.y + matH);
      }
      ctx.stroke();
      // Heavy chalk-ochre box stitching along top seam
      ctx.strokeStyle = "rgba(244, 239, 230, 0.34)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(-10, floor.y + 12);
      ctx.lineTo(this.w + 10, floor.y + 12);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    if (this.dynoFocus > 0.02 && !this.reduced) {
      this.drawDynoFocusOverlay(s);
    }

    if (this.topoTime > 0 && !this.reduced && !showIntent) this.drawPaperReveal(s, dt);
  }

  revealTopo() {
    this.topoTime = this.reduced ? 0 : 0.85;
  }

  private drawLandscape(s: Simulation) {
    const sector = s.route.sector ?? "canyon";
    let plate = this.plates.get(sector);
    if (!plate) {
      plate = new Image();
      plate.decoding = "async";
      plate.src = sectors[sector].art;
      this.plates.set(sector, plate);
    }
    if (!plate.complete || !plate.naturalWidth) return false;
    // Keep some of the vista on tall screens. The distant cliff moves a fraction
    // as far as the holds. Screen-to-world input uses only the main follow camera.
    const scale = Math.max(this.w / plate.naturalWidth, this.h / plate.naturalHeight) * 1.045;
    const w = plate.naturalWidth * scale, h = plate.naturalHeight * scale;
    const dx = this.reduced ? 0 : clamp(this.view.center.x * 0.14, -0.1, 0.1);
    const dy = this.reduced ? 0 : clamp((this.view.center.y - 1.1) * 0.13, -0.28, 0.28);
    this.ctx.drawImage(plate, (this.w - w) * (0.36 + dx), (this.h - h) * (0.55 - dy), w, h);
    return true;
  }

  private drawPaperReveal(s: Simulation, dt: number) {
    const c = this.ctx;
    this.topoTime = Math.max(0, this.topoTime - dt);
    const t = clamp(this.topoTime / 0.68, 0, 1);
    const edge = (this.w + 100) * t * t * (3 - 2 * t) - 50;
    c.save();
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(edge + 36, 0);
    c.lineTo(edge - 36, this.h);
    c.lineTo(0, this.h);
    c.clip();
    c.fillStyle = "#e8dab9";
    c.fillRect(0, 0, this.w, this.h);
    c.strokeStyle = "#cfc19f";
    c.lineWidth = 1;
    c.beginPath();
    for (let y = this.origin.y % 36; y < this.h; y += 36) {
      c.moveTo(0, y); c.lineTo(this.w, y);
    }
    for (let x = this.origin.x % 36; x < this.w; x += 36) {
      c.moveTo(x, 0); c.lineTo(x, this.h);
    }
    c.stroke();
    drawTopo(c, s.route, p => this.toScreen(p), "paper");
    c.restore();
  }

  private drawWallArchitecture() {
    const c = this.ctx;
    const floorY = this.toScreen(v(0, -1.12)).y;

    // Faceted sunlit plywood macro-volumes (12 triangles total -> negligible CPU cost)
    c.save();
    c.beginPath();
    c.rect(-8, -8, this.w + 16, Math.max(0, Math.min(this.h + 16, floorY + 8)));
    c.clip();

    for (const vol of WALL_VOLUMES) {
      const ap = this.toScreen(vol.apex);
      const pts = vol.pts.map((pt) => this.toScreen(pt));
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % pts.length];
        c.fillStyle = vol.tones[i % vol.tones.length];
        c.beginPath();
        c.moveTo(ap.x, ap.y);
        c.lineTo(p0.x, p0.y);
        c.lineTo(p1.x, p1.y);
        c.closePath();
        c.fill();
      }
      // Crisp bevel ridge lines from volume perimeter to apex
      c.strokeStyle = "rgba(255, 240, 220, 0.055)";
      c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % pts.length];
        c.moveTo(p0.x, p0.y);
        c.lineTo(p1.x, p1.y);
        c.moveTo(ap.x, ap.y);
        c.lineTo(p0.x, p0.y);
      }
      c.stroke();
    }

    // Batched plywood panel bevel seams (dark groove + warm lit edge)
    c.strokeStyle = "rgba(10, 8, 7, 0.42)";
    c.lineWidth = 1.4;
    c.beginPath();
    for (let x = -3; x <= 3; x += 0.92) {
      const p = this.toScreen(v(x, 0));
      c.moveTo(p.x - 36, -8);
      c.lineTo(p.x + 32, this.h + 8);
    }
    for (let y = -0.9; y <= 5.2; y += 1.05) {
      const py = this.toScreen(v(0, y)).y;
      c.moveTo(-8, py);
      c.lineTo(this.w + 8, py + (Math.round(y * 10) % 2 === 0 ? 12 : -10));
    }
    c.stroke();

    c.strokeStyle = "rgba(255, 238, 214, 0.045)";
    c.lineWidth = 1;
    c.beginPath();
    for (let x = -3; x <= 3; x += 0.92) {
      const p = this.toScreen(v(x, 0));
      c.moveTo(p.x - 34.5, -8);
      c.lineTo(p.x + 33.5, this.h + 8);
    }
    c.stroke();

    // Batched recessed T-nut bolt holes across visible wall bounds
    const worldMin = this.toWorld(v(-8, Math.min(this.h + 8, floorY))),
      worldMax = this.toWorld(v(this.w + 8, -8)),
      minX =
        -2.3 +
        Math.max(0, Math.ceil((Math.max(-2.3, worldMin.x) + 2.3) / 0.24)) *
          0.24,
      maxX = Math.min(2.4, worldMax.x),
      minY =
        -1.05 +
        Math.max(0, Math.ceil((Math.max(-1.05, worldMin.y) + 1.05) / 0.26)) *
          0.26,
      maxY = Math.min(5.2, worldMax.y);

    c.fillStyle = "rgba(9, 7, 6, 0.52)";
    c.beginPath();
    for (let x = minX; x < maxX; x += 0.24) {
      for (let y = minY; y < maxY; y += 0.26) {
        const p = this.toScreen(v(x, y));
        c.moveTo(p.x + 1.55, p.y);
        c.arc(p.x, p.y, 1.55, 0, Math.PI * 2);
      }
    }
    c.fill();

    c.fillStyle = "rgba(244, 232, 214, 0.07)";
    c.beginPath();
    for (let x = minX; x < maxX; x += 0.24) {
      for (let y = minY; y < maxY; y += 0.26) {
        const p = this.toScreen(v(x, y));
        c.moveTo(p.x + 0.9, p.y + 0.8);
        c.arc(p.x + 0.3, p.y + 0.8, 0.65, 0, Math.PI * 2);
      }
    }
    c.fill();
    c.restore();
  }

  private drawDynoFocusOverlay(s: Simulation) {
    const c = this.ctx,
      focus = clamp(this.dynoFocus, 0, 1),
      cp = this.toScreen(s.rig.com()),
      maxR = Math.max(this.w, this.h) * 0.78;

    c.save();
    const rim = c.createRadialGradient(
      cp.x,
      cp.y,
      Math.min(this.w, this.h) * 0.18,
      this.w * 0.5,
      this.h * 0.5,
      maxR,
    );
    rim.addColorStop(0, "rgba(235, 156, 40, 0)");
    rim.addColorStop(0.62, `rgba(235, 156, 40, ${(0.075 * focus).toFixed(3)})`);
    rim.addColorStop(1, `rgba(235, 156, 40, ${(0.2 * focus).toFixed(3)})`);
    c.fillStyle = rim;
    c.fillRect(0, 0, this.w, this.h);

    c.strokeStyle = `rgba(255, 209, 117, ${(0.34 * focus).toFixed(3)})`;
    c.lineWidth = 2.5;
    c.strokeRect(2, 2, Math.max(0, this.w - 4), Math.max(0, this.h - 4));

    if (!s.contacts.left && !s.contacts.right && s.flight > 0) {
      const pulseR = (0.28 + 0.03 * Math.sin(s.tick * 0.3)) * this.scale;
      c.strokeStyle = `rgba(255, 209, 117, ${(0.42 * focus).toFixed(3)})`;
      c.lineWidth = 2.2;
      c.setLineDash([6, 5]);
      c.beginPath();
      c.arc(cp.x, cp.y, pulseR, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
    }
    c.restore();
  }

  private drawDynoPreview(s: Simulation, showIntent: boolean) {
    if (!showIntent || (!s.contacts.left && !s.contacts.right)) return;
    if (
      this.impactFrame &&
      this.impactFrame.timer > 0 &&
      this.impactFrame.kind !== "launch"
    )
      return;
    const dyn = s as unknown as {
      dynoCharge?: number;
      dynoReady?: boolean;
      dynoWindowRemaining?: number;
      dynoVector?: V;
    };
    const dynoReady = !!dyn.dynoReady;
    if (
      !dynoReady &&
      (!s.contacts.left ||
        !s.contacts.right ||
        (s.contacts.left.age ?? 1) < 0.22 ||
        (s.contacts.right.age ?? 1) < 0.22)
    )
      return;
    const charge = clamp(Number(dyn.dynoCharge ?? 0), 0, 1);
    if (charge <= 0.12) return;
    const windowRem = clamp(
      Number(dyn.dynoWindowRemaining ?? (dynoReady ? 1 : 0)),
      0,
      1,
    );
    const focusActive = this.dynoFocus > 0.02 && !this.reduced;
    const focusAmt = focusActive ? clamp(this.dynoFocus, 0, 1) : 0;
    const dynoVec = dyn.dynoVector;
    const c = this.ctx,
      com = s.rig.com(),
      cp = this.toScreen(com),
      arcR = 0.31 * this.scale,
      startA = -Math.PI * 1.22,
      spanA = Math.PI * 1.44;
    const ringColor = dynoReady
      ? "#ffd175"
      : charge > 0.58
        ? "#eb9c28"
        : "#37c47b";

    c.save();
    if (focusActive && dynoReady) {
      const coilR = arcR + (11 + 3.5 * Math.sin(s.tick * 0.28));
      const coilAlpha = (0.22 + 0.16 * Math.sin(s.tick * 0.28)) * focusAmt;
      c.strokeStyle = `rgba(255, 209, 117, ${coilAlpha.toFixed(3)})`;
      c.lineWidth = 2.4;
      c.setLineDash([8, 5]);
      c.beginPath();
      c.arc(cp.x, cp.y, coilR, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
    }

    c.strokeStyle = "rgba(244, 239, 230, 0.14)";
    c.lineWidth = 3;
    c.lineCap = "round";
    c.beginPath();
    c.arc(cp.x, cp.y, arcR, startA, startA + spanA);
    c.stroke();

    if (dynoReady && !this.reduced) {
      const pulse =
        (focusActive ? 0.36 : 0.28) + 0.14 * Math.sin(s.tick * 0.25);
      c.strokeStyle = `rgba(235, 156, 40, ${pulse.toFixed(2)})`;
      c.lineWidth = focusActive ? 7.5 : 6.5;
      c.beginPath();
      c.arc(cp.x, cp.y, arcR, startA, startA + spanA * charge);
      c.stroke();
    }

    c.strokeStyle = ringColor;
    c.lineWidth = dynoReady ? 3.5 : 2.8;
    c.beginPath();
    c.arc(cp.x, cp.y, arcR, startA, startA + spanA * charge);
    c.stroke();

    if (dynoReady && windowRem > 0.01) {
      const winR = arcR + 6;
      c.strokeStyle = "rgba(244, 239, 230, 0.12)";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(cp.x, cp.y, winR, startA, startA + spanA);
      c.stroke();

      c.strokeStyle = windowRem > 0.35 ? "#5be09b" : "#eb9c28";
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(cp.x, cp.y, winR, startA, startA + spanA * windowRem);
      c.stroke();
    }

    if (dynoReady) {
      const ly = cp.y - 0.78 * this.scale;
      c.font = '700 10.5px "BarlowCondensed", "Fredoka", sans-serif';
      const label = focusActive ? "DYNO FOCUS · OPEN HANDS!" : "DYNO READY!",
        tw = c.measureText(label).width + 18;
      c.fillStyle = "rgba(24, 21, 18, 0.94)";
      c.strokeStyle = focusActive ? "#eb9c28" : "#ffd175";
      c.lineWidth = focusActive ? 1.8 : 1.4;
      c.beginPath();
      c.roundRect(cp.x - tw / 2, ly - 9.5, tw, 19, 9.5);
      c.fill();
      c.stroke();
      c.fillStyle = "#ffd175";
      c.textAlign = "center";
      c.fillText(label, cp.x, ly + 3.4);
    }

    if (
      dynoReady &&
      dynoVec &&
      Math.abs(dynoVec.x) + Math.abs(dynoVec.y) > 0.4
    ) {
      const pts: V[] = [];
      for (let k = 1; k <= 7; k++) {
        const t = k * 0.05;
        pts.push(
          this.toScreen(
            v(
              com.x + dynoVec.x * t,
              com.y + dynoVec.y * t - 0.5 * 9.81 * t * t,
            ),
          ),
        );
      }
      c.strokeStyle = focusActive
        ? "rgba(255, 223, 148, 0.6)"
        : "rgba(255, 209, 117, 0.34)";
      c.lineWidth = focusActive ? 2.1 : 1.6;
      c.setLineDash([3, 4]);
      c.beginPath();
      c.moveTo(cp.x, cp.y);
      for (const pt of pts) c.lineTo(pt.x, pt.y);
      c.stroke();
      c.setLineDash([]);

      c.fillStyle = focusActive
        ? "rgba(235, 156, 40, 0.38)"
        : "rgba(235, 156, 40, 0.24)";
      c.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i],
          gr = (focusActive ? 6.8 : 5.8) - i * 0.35;
        c.moveTo(pt.x + gr, pt.y);
        c.arc(pt.x, pt.y, gr, 0, Math.PI * 2);
      }
      c.fill();

      c.fillStyle = focusActive ? "#fff3cf" : "#ffd175";
      c.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i],
          cr = (focusActive ? 3.6 : 3.1) - i * 0.18;
        c.moveTo(pt.x + cr, pt.y);
        c.arc(pt.x, pt.y, cr, 0, Math.PI * 2);
      }
      c.fill();

      const lastPt = pts[pts.length - 1];
      c.strokeStyle = focusActive ? "#fff3cfdd" : "#ffd175cc";
      c.lineWidth = focusActive ? 1.8 : 1.4;
      c.beginPath();
      c.arc(lastPt.x, lastPt.y, focusActive ? 6.2 : 5.4, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }

  private drawImpactOverlay(imp: NonNullable<Renderer["impactFrame"]>) {
    const c = this.ctx,
      center = this.toScreen(imp.p),
      progress = clamp(1 - imp.timer / imp.duration, 0, 1),
      fade = clamp(imp.timer / imp.duration, 0, 1),
      ringColor = imp.kind === "apex" ? "#ffd175" : "#f4efe6";

    c.save();
    // Broken splinters of chalk follow the impulse and clear the catch silhouette.
    const axis = Math.atan2(-imp.dir.y, imp.dir.x) + Math.PI;
    c.fillStyle = ringColor;
    c.globalAlpha = fade * 0.9;
    for (let i = 0; i < 13; i++) {
      const angle = axis + (i - 6) * 0.29;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const len = (0.028 + (i % 4) * 0.015) * this.scale;
      const distance = (0.10 + progress * (0.24 + i % 3 * 0.10)) * this.scale;
      const x = center.x + dx * distance, y = center.y + dy * distance;
      c.beginPath();
      c.moveTo(x - dy * 1.7, y + dx * 1.7);
      c.lineTo(x + dx * len, y + dy * len);
      c.lineTo(x + dy * 1.2, y - dx * 1.2);
      c.fill();
    }
    c.restore();
  }

  private hold(
    h: Hold,
    visited: boolean,
    occupied: boolean,
    s: Simulation,
    showIntent: boolean,
  ) {
    const c = this.ctx,
      p = this.toScreen(h.p),
      r = h.radius * this.scale,
      plate = h.kind === "sloper" ? undefined : prints[h.finish ? "top" : h.kind];

    if (showIntent && s.state !== "finished") {
      const reaching = hands.find((side) => {
        if (s.contacts[side]) return false;
        const aim = s.rig.aim(side, s.input);
        if (dist(aim, h.p) <= h.radius + 0.08) return true;
        const patch = holdPatch(h, side);
        return dist(aim, patch.center) <= patch.radius + 0.08;
      });
      if (reaching) {
        const ringColor = WRIST_TAPE[reaching];
        c.save();
        c.strokeStyle = ringColor + "88";
        c.fillStyle = ringColor + "18";
        c.lineWidth = 2.4;
        c.beginPath();
        c.arc(p.x, p.y, (h.radius + 0.044) * this.scale, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.restore();
      }
    }

    const impactRim =
      !this.reduced &&
      !!this.impactFrame &&
      this.impactFrame.timer > 0 &&
      this.impactFrame.kind !== "launch" &&
      dist(h.p, this.impactFrame.p) <= h.radius + 0.16;

    c.save();
    c.translate(p.x, p.y);
    if (h.direction.y < 0) c.rotate(Math.PI);
    else if (Math.abs(h.direction.x) > 0.2)
      c.rotate(-Math.atan2(h.direction.x, h.direction.y));

    const width = h.matchOffset ? 2 * h.matchOffset * this.scale + 1.36 * r :
      r * (h.kind === "pinch" && !h.finish ? 1.15 : 2.24);
    const height = r * (h.finish ? 1.35 : h.kind === "crimp" ? 0.73 : h.kind === "pinch" ? 2.22 : 1.50);
    if (h.kind === "sloper") {
      c.save();
      c.scale(r, r);
      const stone = c.createLinearGradient(0, -.61, .15, .48);
      stone.addColorStop(0, "#dad5bd");
      stone.addColorStop(.43, "#a49aa0");
      stone.addColorStop(1, "#565362");
      c.fillStyle = stone;
      c.fill(SLOPER_FACE);
      c.strokeStyle = "#353846";
      c.lineWidth = .05;
      c.stroke(SLOPER_FACE);
      c.fillStyle = "#f0e7ce";
      c.fill(SLOPER_LIP);
      c.strokeStyle = "#514c5d";
      c.lineWidth = .025;
      for (let row = 0; row < 3; row++) {
        c.beginPath();
        c.moveTo(-.66 + row * .08, -.08 + row * .11);
        c.quadraticCurveTo(-.16, -.20 + row * .14, .67 - row * .1, -.03 + row * .12);
        c.stroke();
      }
      c.restore();
    } else if (plate?.complete && plate.naturalWidth) {
      c.save();
      if (h.p.x < 0) c.scale(-1, 1);
      c.rotate(Math.sin(h.p.y * 13 + h.p.x * 4) * 0.08);
      c.drawImage(plate, -width / 2, -height / 2, width, height);
      c.restore();
    } else {
      c.fillStyle = h.finish ? "#e6d5af" : h.kind === "jug" ? "#85965d" : h.kind === "crimp" ? "#d6a64e" : "#c06747";
      c.fillRect(-width / 2, -height / 2, width, height);
    }
    if (occupied || visited || impactRim) {
      c.strokeStyle = impactRim ? "#ffefbe" : "#e8dfc3";
      c.lineWidth = impactRim ? 2.8 : 1.7;
      c.beginPath();
      c.moveTo(-width * .32, -height * .28);
      c.lineTo(-width * .12, -height * .38);
      c.lineTo(width * .06, -height * .40);
      c.stroke();
    }

    // Dual match zone arcs + TOP volume stamp
    if (h.match) {
      const patchOffset = (h.matchOffset ?? Math.min(0.084, h.radius * 0.5)) * this.scale;
      for (const [sign, tint] of [
        [-1, "#4d8ef7cc"],
        [1, "#f2a93bcc"],
      ] as const) {
        c.strokeStyle = tint;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(
          sign * patchOffset,
          -r * 0.12,
          Math.max(4.5, r * 0.23),
          Math.PI * 1.08,
          Math.PI * 1.92,
        );
        c.stroke();
      }
    }

    if (h.finish) {
      c.font = '700 9.5px "BarlowCondensed", "Bebas Neue", sans-serif';
      c.fillStyle = "#2b241d";
      c.textAlign = "center";
      c.fillText("TOP", 0, r * 0.06);
    }

    c.restore();

    // Directional chevron cues for undercling / sidepull
    if (h.direction.y < -0.5 || Math.abs(h.direction.x) > 0.2) {
      const dirLen = Math.hypot(h.direction.x, h.direction.y) || 1,
        nx = h.direction.x / dirLen,
        ny = h.direction.y / dirLen;
      const edge = this.toScreen(
        add(h.p, mul(v(nx, ny), h.radius + 0.056)),
      );
      const inAngle = Math.atan2(ny, -nx);
      c.save();
      c.translate(edge.x, edge.y);
      c.rotate(inAngle);
      c.strokeStyle = h.direction.y < -0.5 ? "#5be09bee" : "#ffd175ee";
      c.lineWidth = 1.9;
      c.lineCap = "round";
      c.lineJoin = "round";
      for (const offset of [-3.5, 1.5]) {
        c.beginPath();
        c.moveTo(offset - 4, -4.2);
        c.lineTo(offset, 0);
        c.lineTo(offset - 4, 4.2);
        c.stroke();
      }
      c.restore();
    }

    const labelOffset = h.direction.y < -0.5 ? r + 14 : r + 13;
    c.font = '700 10.5px "BarlowCondensed", "Fredoka", sans-serif';
    c.textAlign = "center";
    c.fillStyle = h.finish
      ? "#f5ede0"
      : visited
        ? "#5be09b"
        : "rgba(244, 239, 230, 0.56)";
    if (!h.finish && h.label) c.fillText(h.label, p.x, p.y - labelOffset);
    if (visited && !occupied) {
      c.fillStyle = "#5be09b";
      c.font = '700 10px "Fredoka", sans-serif';
      c.fillText("✓", p.x + r + 9, p.y + 2);
    }
  }

  /** Sculpted anatomical tapered limb polygon in screen space (no stick lines!). */
  private drawSculptedLimb(
    aWorld: V,
    bWorld: V,
    rAWorld: number,
    rBWorld: number,
    bulgeFrac: number,
    bulgeAsym: number,
    fill: string,
    highlight: string | null,
    outline = "#171310",
  ) {
    const c = this.ctx;
    const A = this.toScreen(aWorld);
    const B = this.toScreen(bWorld);
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const L = Math.hypot(dx, dy) || 1;
    const ux = dx / L;
    const uy = dy / L;
    const nx = -uy;
    const ny = ux;
    const rA = rAWorld * this.scale;
    const rB = rBWorld * this.scale;
    const midR = (rA * 0.58 + rB * 0.42) * (1 + bulgeFrac);
    const c1Dist = L * 0.42;
    const topBulge = midR * (1 + bulgeAsym * 0.22);
    const botBulge = midR * (1 - bulgeAsym * 0.14);

    c.save();
    c.beginPath();
    c.moveTo(A.x + nx * rA, A.y + ny * rA);
    c.quadraticCurveTo(
      A.x + ux * c1Dist + nx * topBulge,
      A.y + uy * c1Dist + ny * topBulge,
      B.x + nx * rB,
      B.y + ny * rB,
    );
    c.arc(
      B.x,
      B.y,
      rB,
      Math.atan2(ny, nx),
      Math.atan2(-ny, -nx),
      true,
    );
    c.quadraticCurveTo(
      A.x + ux * (L * 0.52) - nx * botBulge,
      A.y + uy * (L * 0.52) - ny * botBulge,
      A.x - nx * rA,
      A.y - ny * rA,
    );
    c.arc(
      A.x,
      A.y,
      rA,
      Math.atan2(-ny, -nx),
      Math.atan2(ny, nx),
      true,
    );
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (outline) {
      c.strokeStyle = outline;
      c.lineWidth = 1;
      c.stroke();
      c.save();
      c.clip();
      c.fillStyle = "rgba(48,30,40,.32)";
      c.beginPath();
      c.moveTo(A.x - nx * rA, A.y - ny * rA);
      c.lineTo(A.x + ux * L * .32, A.y + uy * L * .32);
      c.lineTo(B.x - nx * rB * .40, B.y - ny * rB * .40);
      c.lineTo(B.x - nx * rB * 2, B.y - ny * rB * 2);
      c.fill();
      c.restore();
    }
    if (highlight) {
      c.strokeStyle = highlight;
      c.lineWidth = Math.max(1.2, rB * 0.42);
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(A.x + ux * (L * 0.18) + nx * (rA * 0.45), A.y + uy * (L * 0.18) + ny * (rA * 0.45));
      c.quadraticCurveTo(
        A.x + ux * c1Dist + nx * (topBulge * 0.55),
        A.y + uy * c1Dist + ny * (topBulge * 0.55),
        B.x - ux * (L * 0.16) + nx * (rB * 0.45),
        B.y - uy * (L * 0.16) + ny * (rB * 0.45),
      );
      c.stroke();
    }
    c.restore();
  }

  /** Real arched bouldering climbing shoe with dark rubber rand & ochre velcro strap. */
  private drawClimbingShoe(ankleWorld: V, side: Hand, shinAngleScreen: number) {
    const c = this.ctx;
    const fp = this.toScreen(ankleWorld);
    const dir = side === "left" ? -1 : 1;
    const u = Math.max(2.6, 0.015 * this.scale);

    c.save();
    c.translate(fp.x, fp.y);
    c.rotate(clamp(shinAngleScreen * 0.25, -0.35, 0.35));

    // Arched downturned sole & aggressive rubber toe rand
    c.fillStyle = "#191614";
    c.strokeStyle = "#0b0908";
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(-dir * u * 2.1, -u * 1.1);
    c.quadraticCurveTo(dir * u * 1.2, -u * 1.5, dir * u * 4.4, u * 0.55);
    c.quadraticCurveTo(dir * u * 4.8, u * 1.85, dir * u * 2.9, u * 1.95);
    c.quadraticCurveTo(dir * u * 0.4, u * 1.15, -dir * u * 1.9, u * 1.65);
    c.quadraticCurveTo(-dir * u * 2.8, u * 0.65, -dir * u * 2.1, -u * 1.1);
    c.closePath();
    c.fill();
    c.stroke();

    // Terracotta/ochre microfiber upper panel
    c.fillStyle = "#d96b43";
    c.beginPath();
    c.moveTo(-dir * u * 1.3, -u * 0.95);
    c.quadraticCurveTo(dir * u * 0.9, -u * 1.25, dir * u * 2.6, -u * 0.05);
    c.quadraticCurveTo(dir * u * 0.8, u * 0.65, -dir * u * 1.2, u * 0.45);
    c.closePath();
    c.fill();

    // Ochre velcro closure strap + chalk-white buckle tab
    c.strokeStyle = "#eb9c28";
    c.lineWidth = Math.max(1.8, u * 0.72);
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-dir * u * 0.2, -u * 1.05);
    c.lineTo(dir * u * 1.15, u * 0.45);
    c.stroke();

    // Heel pull-tab loop
    c.strokeStyle = "#eb9c28";
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(-dir * u * 2.0, -u * 0.8);
    c.lineTo(-dir * u * 2.7, -u * 1.35);
    c.stroke();

    c.restore();
  }

  /** Readable sculpted hand gesture pose + colored L/R athletic wrist tape at `hp`. */
  private drawHandPose(
    elbowWorld: V,
    handWorld: V,
    side: Hand,
    grip: Grip,
    skin: string,
    highStrain: boolean,
    compression: number,
  ) {
    const c = this.ctx;
    const ep = this.toScreen(elbowWorld);
    const hp = this.toScreen(handWorld);
    const foreAng = Math.atan2(hp.y - ep.y, hp.x - ep.x);
    const tapeColor = WRIST_TAPE[side];
    const u = clamp(0.0135 * this.scale, 1.9, 3.6);
    const mirror = side === "left" ? -1 : 1;

    // 1. Colored athletic wrist tape cuff just behind the wrist joint along forearm
    c.save();
    c.translate(hp.x, hp.y);
    c.rotate(foreAng);
    c.fillStyle = tapeColor;
    c.strokeStyle = "#14110e";
    c.lineWidth = 1.2;
    c.beginPath();
    c.roundRect(-u * 3.1, -u * 1.65, u * 1.85, u * 3.3, 2);
    c.fill();
    c.stroke();
    c.restore();

    // 2. Sculpted hand & finger pose centered on contact point `hp`
    const handFill = highStrain ? "#f0a58e" : skin;
    const gStr = grip as string;
    c.save();
    c.translate(hp.x, hp.y);
    if (compression > 0) c.scale(1 + compression * .1, 1 - compression * .23);
    c.strokeStyle = "#171310";
    c.lineWidth = 1.25;
    c.lineCap = "round";
    c.lineJoin = "round";

    if (gStr === "release") {
      // Open 5-finger splayed hand (palm + 5 clearly spread chalked fingers)
      c.fillStyle = handFill;
      c.beginPath();
      c.ellipse(0, u * 0.7, u * 2.0, u * 1.8, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      const angles = [
        -Math.PI * 0.5 - mirror * 0.92,
        -Math.PI * 0.5 - mirror * 0.44,
        -Math.PI * 0.5,
        -Math.PI * 0.5 + mirror * 0.42,
        -Math.PI * 0.5 + mirror * 0.82,
      ];
      const lengths = [u * 2.7, u * 3.4, u * 3.7, u * 3.3, u * 2.6];
      for (let i = 0; i < 5; i++) {
        const a = angles[i];
        const lenF = lengths[i];
        const fx = Math.cos(a) * lenF;
        const fy = Math.sin(a) * lenF;
        c.strokeStyle = "#171310";
        c.lineWidth = u * 1.15;
        c.beginPath();
        c.moveTo(Math.cos(a) * u * 1.1, u * 0.3 + Math.sin(a) * u * 1.1);
        c.lineTo(fx, fy);
        c.stroke();

        c.strokeStyle = handFill;
        c.lineWidth = u * 0.76;
        c.beginPath();
        c.moveTo(Math.cos(a) * u * 1.1, u * 0.3 + Math.sin(a) * u * 1.1);
        c.lineTo(fx, fy);
        c.stroke();

        // White chalked fingertip pad
        c.fillStyle = "#f7f3eb";
        c.beginPath();
        c.arc(fx, fy, u * 0.44, 0, Math.PI * 2);
        c.fill();
      }
    } else if (gStr === "crimp") {
      // Arched 4-finger claw hook biting downward onto crisp edge
      c.fillStyle = handFill;
      // Arched back of hand
      c.beginPath();
      c.moveTo(-u * 2.2, u * 1.1);
      c.quadraticCurveTo(0, -u * 2.5, u * 2.2, u * 1.1);
      c.closePath();
      c.fill();
      c.stroke();

      // 4 arched PIP-joint claw fingers hooking onto top edge
      for (let k = 0; k < 4; k++) {
        const kx = (k - 1.5) * u * 1.08;
        c.fillStyle = handFill;
        c.beginPath();
        c.roundRect(kx - u * 0.48, -u * 2.15, u * 0.96, u * 2.45, u * 0.42);
        c.fill();
        c.stroke();
        // Sharp PIP knuckle ridge + chalked biting tip
        c.fillStyle = "#f7f3eb";
        c.beginPath();
        c.arc(kx, -u * 1.85, u * 0.4, 0, Math.PI * 2);
        c.fill();
      }
    } else if (gStr === "sloper") {
      c.fillStyle = handFill;
      c.beginPath();
      c.ellipse(0, u * .45, u * 1.8, u * 1.45, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      for (let finger = 0; finger < 4; finger++) {
        const x = (finger - 1.5) * u * .86;
        const y = -u * (2.4 - .36 * Math.abs(finger - 1.5));
        c.beginPath();
        c.roundRect(x - u * .42, y, u * .84, u * 2.6, u * .42);
        c.fill();
        c.stroke();
      }
    } else if (gStr === "pinch") {
      // Opposed thumb + 4-finger clamp squeezing inward from opposite sides
      const dir = side === "left" ? 1 : -1;
      // 4 grouped fingers clamping from outer flank
      c.fillStyle = handFill;
      c.beginPath();
      c.moveTo(-dir * u * 0.5, u * 1.9);
      c.quadraticCurveTo(-dir * u * 2.8, 0, -dir * u * 0.9, -u * 2.35);
      c.quadraticCurveTo(-dir * u * 0.1, -u * 1.7, -dir * u * 0.5, u * 1.9);
      c.fill();
      c.stroke();

      // Opposed thumb clamping inward from inner flank
      c.beginPath();
      c.moveTo(dir * u * 0.3, u * 1.8);
      c.quadraticCurveTo(dir * u * 2.6, u * 0.25, dir * u * 1.15, -u * 1.55);
      c.quadraticCurveTo(dir * u * 0.4, -u * 0.9, dir * u * 0.3, u * 1.8);
      c.fill();
      c.stroke();

      // Chalk on opposed thumb pad & finger tips
      c.fillStyle = "#f7f3eb";
      c.beginPath();
      c.arc(-dir * u * 0.95, -u * 2.0, u * 0.48, 0, Math.PI * 2);
      c.arc(dir * u * 1.1, -u * 1.35, u * 0.48, 0, Math.PI * 2);
      c.fill();
    } else {
      // Jug (and fallback): solid clenched 4-knuckle fist locked over bucket rim
      c.fillStyle = handFill;
      c.beginPath();
      c.roundRect(-u * 2.15, -u * 1.55, u * 4.3, u * 3.1, u * 1.1);
      c.fill();
      c.stroke();

      // 4 distinct clenched knuckles across top ridge
      for (let k = 0; k < 4; k++) {
        const kx = (k - 1.5) * u * 1.02;
        c.fillStyle = handFill;
        c.beginPath();
        c.arc(kx, -u * 1.25, u * 0.62, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      // Thumb locked securely across front of fist
      c.beginPath();
      c.roundRect(-u * 1.5, -u * 0.1, u * 2.8, u * 1.05, u * 0.5);
      c.fill();
      c.stroke();

      // Chalk dust across upper knuckle ridge
      c.fillStyle = "rgba(247, 243, 235, 0.82)";
      c.beginPath();
      c.ellipse(0, -u * 1.48, u * 1.75, u * 0.34, 0, 0, Math.PI * 2);
      c.fill();
    }

    c.restore();
  }

  private body(
    s: Simulation,
    selected: Hand,
    intent: boolean,
  ) {
    const c = this.ctx,
      rig = s.rig,
      torso = rig.torso,
      torsoPos = torso.getPosition(),
      torsoAngle = torso.getAngle(),
      vel = rig.velocity();
    const tuck = this.reduced ? 0 : clamp(Math.abs(vel.x) * 0.05 + Math.max(0, vel.y) * 0.025, 0, 0.15);
    // 2-segment articulated legs solved via IK from hip sockets to passive foot anchors
    const hipL = torso.getWorldPoint(v(-0.095, -0.24)),
      hipR = torso.getWorldPoint(v(0.095, -0.24)),
      footL = rig.legs.getWorldPoint(v(-0.13 - tuck * .35, -0.21 + tuck)),
      footR = rig.legs.getWorldPoint(v(0.15 + tuck * .20, -0.17 + tuck * .55)),
      kneeL = ik(hipL, footL, 0.255, 0.255, -1).point,
      kneeR = ik(hipR, footR, 0.255, 0.255, 1).point;

    // Depth-sort arms: active/free or newly crossed arm in front
    let frontSide: Hand = selected;
    if (!s.contacts.left && s.contacts.right) frontSide = "left";
    else if (!s.contacts.right && s.contacts.left) frontSide = "right";
    else if (
      s.contacts.left &&
      s.contacts.right &&
      Math.abs(s.contacts.left.age - s.contacts.right.age) > 1e-4
    ) {
      frontSide =
        s.contacts.left.age < s.contacts.right.age ? "left" : "right";
    }
    const backSide: Hand = frontSide === "left" ? "right" : "left";
    const armOrder: [Hand, Hand] = [backSide, frontSide];

    // 1. Soft wall cast shadow behind climber
    const shadowCol = "rgba(10, 8, 7, 0.34)";
    c.save();
    const shadowOffset = this.scale * (0.045 + clamp(s.flight, 0, 0.3) * 0.32);
    c.translate(shadowOffset, shadowOffset * 0.75);
    this.drawSculptedLimb(hipL, kneeL, 0.068, 0.05, 0.14, -1, shadowCol, null, "");
    this.drawSculptedLimb(kneeL, footL, 0.048, 0.032, 0.12, -1, shadowCol, null, "");
    this.drawSculptedLimb(hipR, kneeR, 0.068, 0.05, 0.14, 1, shadowCol, null, "");
    this.drawSculptedLimb(kneeR, footR, 0.048, 0.032, 0.12, 1, shadowCol, null, "");
    const sp = this.toScreen(torsoPos);
    c.save();
    c.translate(sp.x, sp.y);
    c.rotate(-torsoAngle);
    c.fillStyle = shadowCol;
    c.beginPath();
    c.moveTo(-0.22 * this.scale, -0.32 * this.scale);
    c.quadraticCurveTo(0, -0.39 * this.scale, 0.22 * this.scale, -0.32 * this.scale);
    c.lineTo(0.16 * this.scale, 0.28 * this.scale);
    c.quadraticCurveTo(0, 0.35 * this.scale, -0.16 * this.scale, 0.28 * this.scale);
    c.closePath();
    c.fill();
    c.beginPath();
    c.ellipse(0, -0.52 * this.scale, 0.14 * this.scale, 0.16 * this.scale, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    for (const side of armOrder) {
      const sh = rig.shoulder(side),
        elPt = rig.arms[side].elbow.getAnchorA(),
        hd = rig.hand(side);
      this.drawSculptedLimb(sh, elPt, 0.055, 0.044, 0.14, side === "left" ? -1 : 1, shadowCol, null, "");
      this.drawSculptedLimb(elPt, hd, 0.046, 0.03, 0.14, side === "left" ? -1 : 1, shadowCol, null, "");
    }
    c.restore();

    // 2. Back arm (drawn behind torso when crossing/supporting)
    this.drawClimberArm(s, backSide, false);

    this.printLimb("calf", kneeL, footL, 0.09);
    this.printLimb("calf", kneeR, footR, 0.09);
    this.printLimb("thigh", hipL, kneeL, 0.145);
    this.printLimb("thigh", hipR, kneeR, 0.145);

    const shinAngL = Math.atan2(
      this.toScreen(footL).y - this.toScreen(kneeL).y,
      this.toScreen(footL).x - this.toScreen(kneeL).x,
    ) - Math.PI * 0.5;
    const shinAngR = Math.atan2(
      this.toScreen(footR).y - this.toScreen(kneeR).y,
      this.toScreen(footR).x - this.toScreen(kneeR).x,
    ) - Math.PI * 0.5;
    this.drawClimbingShoe(footL, "left", shinAngL);
    this.drawClimbingShoe(footR, "right", shinAngR);

    c.save();
    c.translate(sp.x, sp.y);
    c.rotate(-torsoAngle);
    const sc = this.scale;
    if (prints.climber.complete && prints.climber.naturalWidth) {
      c.drawImage(prints.climber, -0.225 * sc, -0.69 * sc, 0.45 * sc, 1.01 * sc);
    } else {
      c.fillStyle = "#cb9849";
      c.fillRect(-0.18 * sc, -0.30 * sc, 0.36 * sc, 0.56 * sc);
    }
    c.restore();

    // 5. Front arm (drawn in front of torso for clear crossed-arm readability)
    this.drawClimberArm(s, frontSide, true);

    // 6. Contact strain rings, L/R badges & intent guides
    for (const side of armOrder) {
      const shoulder = rig.shoulder(side),
        hand = rig.hand(side),
        hp = this.toScreen(hand),
        contact = s.contacts[side],
        accent = WRIST_TAPE[side];
      const strainVal =
        typeof (s as { strain?: (h: Hand) => number }).strain === "function"
          ? s.strain(side)
          : 0;
      const highStrain =
        !!contact &&
        (contact.load > 1.15 || contact.drift > 0.025 || strainVal > 0.72);

      if (contact && this.catchCues) {
        this.drawContactChalk(this.toScreen(contact.anchor), accent, contact.age);
      }
      if (contact?.sloperWarning) {
        c.save();
        c.translate(hp.x, hp.y + 18);
        c.scale(contact.sloperWarning, 1);
        c.strokeStyle = "#ffe4a1";
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(-8, 0);
        c.lineTo(7, 0);
        c.moveTo(2, -4);
        c.lineTo(7, 0);
        c.lineTo(2, 4);
        c.stroke();
        c.restore();
      }
      if (highStrain) {
        const sev = clamp(
            Math.max(
              strainVal,
              (contact!.load - 0.85) / 0.65,
              contact!.drift / 0.08,
            ),
            0.35,
            1,
          ),
          warnColor = sev > 0.82 ? "#ec4e32" : "#f0a830",
          pulse = this.reduced ? 0 : Math.sin(s.tick * 0.24) * 1.4;
        c.save();
        c.strokeStyle = warnColor;
        c.lineWidth = 2.6;
        c.beginPath();
        c.arc(
          hp.x,
          hp.y,
          17 + pulse,
          -Math.PI * 0.85,
          -Math.PI * 0.85 + Math.PI * (0.7 + sev * 0.9),
        );
        c.stroke();
        c.restore();
        if (
          !this.reduced &&
          s.tick !== this.strainTick[side] &&
          s.tick % 6 === 0
        ) {
          this.strainTick[side] = s.tick;
          const jitter = ((s.tick * 17 + (side === "left" ? 3 : 9)) % 11) - 5;
          this.particles.push({
            p: add(hand, v(jitter * 0.008, -0.02)),
            vel: v(jitter * 0.04, -0.25),
            life: 0.36,
            color: warnColor,
          });
        }
      }

      // Crisp L / R wrist tag pill above hand
      c.font = '700 9.5px "BarlowCondensed", "Fredoka", sans-serif';
      c.fillStyle = accent;
      c.textAlign = "center";
      c.fillText(side === "left" ? "L" : "R", hp.x, hp.y - 18);

      if (intent) {
        const target = this.toScreen(rig.aim(side, s.input));
        const motion = s.input[side].arm;
        if (motion) {
          const elbowAim = this.toScreen(
            add(
              shoulder,
              v(0.36 * Math.cos(motion.upper), 0.36 * Math.sin(motion.upper)),
            ),
          );
          const shoulderAim = this.toScreen(shoulder);
          c.strokeStyle = accent + "58";
          c.lineWidth = 1.5;
          c.setLineDash([3, 4]);
          c.beginPath();
          c.moveTo(shoulderAim.x, shoulderAim.y);
          c.lineTo(elbowAim.x, elbowAim.y);
          c.lineTo(target.x, target.y);
          c.stroke();
          c.setLineDash([]);
          c.fillStyle = accent + "88";
          c.beginPath();
          c.arc(elbowAim.x, elbowAim.y, 2.5, 0, Math.PI * 2);
          c.fill();
        }
        c.strokeStyle = accent + "aa";
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(hp.x, hp.y);
        c.lineTo(target.x, target.y);
        c.stroke();
        c.setLineDash([3, 3]);
        c.beginPath();
        c.arc(target.x, target.y, 9, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
        c.font = '700 9px "BarlowCondensed", "Fredoka", sans-serif';
        c.fillStyle = accent;
        c.textAlign = "center";
        c.fillText(
          side === "left" ? "L AIM" : "R AIM",
          target.x,
          target.y + 21,
        );
      }
    }


  }

  private printLimb(part: "arm" | "forearm" | "thigh" | "calf", from: V, to: V, thickness: number) {
    const c = this.ctx, a = this.toScreen(from), b = this.toScreen(to);
    const width = this.scale * thickness;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const overlap = Math.min(length * 0.10, width * 0.28);
    const column = { arm: 0, forearm: 1, thigh: 2, calf: 3 }[part];
    c.save();
    c.translate(a.x, a.y);
    c.rotate(Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2);
    if (prints.limbs.complete && prints.limbs.naturalWidth) {
      c.drawImage(prints.limbs, column * 96, 0, 96, 256, -width / 2, -overlap, width, length + 2 * overlap);
    } else {
      c.fillStyle = column < 2 ? "#bd8256" : "#364149";
      c.fillRect(-width / 2, -overlap, width, length + 2 * overlap);
    }
    c.restore();
  }

  private drawContactChalk(p: V, tape: string, age: number) {
    const c = this.ctx;
    const r = clamp(this.scale * .065, 12, 20);
    c.save();
    c.translate(p.x, p.y);
    c.lineCap = "round";
    c.lineWidth = 4.5;
    c.strokeStyle = "#292e31";
    c.beginPath();
    c.arc(0, 0, r, .12 * Math.PI, .88 * Math.PI);
    c.stroke();
    c.strokeStyle = tape;
    c.lineWidth = 2.5;
    c.stroke();
    c.globalAlpha = this.reduced ? .9 : clamp(1 - age / .52, .35, 1);
    c.strokeStyle = "#fff0cd";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-r * .67, r * .83);
    c.lineTo(-r * .77, r);
    c.moveTo(0, r + 3);
    c.lineTo(0, r + 7);
    c.moveTo(r * .67, r * .83);
    c.lineTo(r * .77, r);
    c.stroke();
    c.restore();
  }

  private drawClimberArm(
    s: Simulation,
    side: Hand,
    isFront: boolean,
  ) {
    const rig = s.rig;
    const shoulder = rig.shoulder(side);
    const rawElbow = rig.arms[side].elbow.getAnchorA();
    const hand = rig.hand(side);
    const reserve = s.reserve[side];
    const contact = s.contacts[side];

    // Subtle muscle tremor along forearm/elbow when reserve < 0.35 (contact point stays exact!)
    let elbow: V = rawElbow;
    if (!this.reduced && reserve < 0.35) {
      const intensity = clamp((0.35 - reserve) / 0.35, 0.2, 1);
      const phase = s.tick * 0.85 + (side === "left" ? 0 : 2.1);
      const jitter = Math.sin(phase) * 0.0085 * intensity;
      const d = sub(hand, shoulder);
      const dLen = Math.hypot(d.x, d.y) || 1;
      elbow = add(rawElbow, v((-d.y / dLen) * jitter, (d.x / dLen) * jitter));
    }

    const skinFore = isFront ? "#cf8d59" : "#ac6948";
    this.printLimb("arm", shoulder, elbow, 0.108);
    this.printLimb("forearm", elbow, hand, 0.09);

    const strainVal =
      typeof (s as { strain?: (h: Hand) => number }).strain === "function"
        ? s.strain(side)
        : 0;
    const highStrain =
      !!contact &&
      (contact.load > 1.15 || contact.drift > 0.025 || strainVal > 0.72);
    const shownGrip = contact && (this.catchCues || s.input[side].grip === "unknown" || contact.hold.kind === "sloper")
      ? contact.hold.kind
      : s.input[side].grip;
    const compression = this.catchCues && contact && !this.reduced ? clamp(1 - contact.age / .14, 0, 1) : 0;
    this.drawHandPose(elbow, hand, side, shownGrip, skinFore, highStrain, compression);
  }

  private effect(e: SimEvent, s: Simulation) {
    const impact = e.impact;
    const isApex = impact === "apex" || e.message.includes("Apex");
    const isDynoCatch =
      !isApex &&
      (impact === "dyno" || (e.kind === "catch" && /dyno/i.test(e.message)));
    const isDynoLaunch =
      impact === "launch" || (e.kind === "launch" && /dyno/i.test(e.message));
    const isFinish = impact === "finish" || e.kind === "finish";

    const vel = s.rig.velocity(),
      vLen = Math.hypot(vel.x, vel.y),
      toEvent = sub(e.p, s.rig.com()),
      toLen = Math.hypot(toEvent.x, toEvent.y),
      dir =
        vLen > 0.25
          ? v(vel.x / vLen, vel.y / vLen)
          : toLen > 0.05
            ? v(toEvent.x / toLen, toEvent.y / toLen)
            : v(0, 1);

    if (isFinish) {
      this.impactFrame = {
        timer: 0.07,
        duration: 0.07,
        kind: "finish",
        p: { ...e.p },
        dir,
      };
      this.callouts.push({
        p: add(e.p, v(0, 0.35)),
        text: "BOULDER SENT!",
        age: 0,
        duration: 1.15,
        color: "#f5ede0",
        accent: "#ffd175",
        bg: "rgba(24, 21, 18, 0.94)",
        emphasis: true,
      });
    } else if (isApex || isDynoCatch) {
      const prevCenter =
        this.impactFrame &&
        this.impactFrame.timer > 0 &&
        (this.impactFrame.kind === "apex" || this.impactFrame.kind === "dyno")
          ? v(
              (this.impactFrame.p.x + e.p.x) * 0.5,
              Math.max(this.impactFrame.p.y, e.p.y),
            )
          : { ...e.p };
      const upgradeApex =
        isApex ||
        (this.impactFrame?.timer && this.impactFrame.kind === "apex");
      this.impactFrame = {
        timer: upgradeApex ? 0.065 : 0.055,
        duration: upgradeApex ? 0.065 : 0.055,
        kind: upgradeApex ? "apex" : "dyno",
        p: prevCenter,
        dir,
      };
      const existing = this.callouts.find(
        (c) =>
          c.age < 0.08 &&
          (c.text === "DYNO CAUGHT!" || c.text === "APEX DYNO!"),
      );
      if (existing) {
        existing.p = v(
          (existing.p.x + e.p.x) * 0.5,
          Math.max(existing.p.y, e.p.y),
        );
        if (isApex) {
          existing.text = "APEX DYNO!";
          existing.duration = 1.08;
          existing.color = "#ffd175";
          existing.accent = "#eb9c28";
          existing.bg = "rgba(32, 26, 20, 0.94)";
        }
      } else if (isApex) {
        this.callouts.push({
          p: { ...e.p },
          text: "APEX DYNO!",
          age: 0,
          duration: 1.08,
          color: "#ffd175",
          accent: "#eb9c28",
          bg: "rgba(32, 26, 20, 0.94)",
          emphasis: true,
        });
      } else {
        this.callouts.push({
          p: { ...e.p },
          text: "DYNO CAUGHT!",
          age: 0,
          duration: 0.98,
          color: "#8ef5be",
          accent: "#2fb370",
          bg: "rgba(24, 21, 18, 0.92)",
          emphasis: true,
        });
      }
    } else if (isDynoLaunch) {
      this.impactFrame = {
        timer: 0.045,
        duration: 0.045,
        kind: "launch",
        p: { ...e.p },
        dir,
      };
      this.callouts.push({
        p: { ...e.p },
        text: "DYNO LAUNCH!",
        age: 0,
        duration: 0.86,
        color: "#ffd175",
        accent: "#eb9c28",
        bg: "rgba(24, 21, 18, 0.90)",
        emphasis: true,
      });
    } else if (e.kind === "catch" && (e.deadpoint || (!this.catchCues && /clean/i.test(e.message)))) {
      this.callouts.push({
        p: { ...e.p },
        text: e.deadpoint ? "DEADPOINT" : "CLEAN CATCH",
        age: 0,
        duration: 0.9,
        color: "#f4efe6",
        accent: "#2fb370",
        bg: "rgba(24, 21, 18, 0.88)",
        emphasis: false,
      });
    }
    if (this.callouts.length > 4) {
      this.callouts.splice(0, this.callouts.length - 4);
    }

    if (isDynoLaunch) {
      for (let i = 0; i < 14; i++) {
        const spread = (i / 13 - 0.5) * 1.6;
        const speed = 0.45 + (i % 4) * 0.22;
        this.particles.push({
          p: { ...e.p },
          vel: v(
            Math.sin(spread) * speed - dir.x * 0.25,
            Math.cos(spread) * 0.4 + 0.35,
          ),
          life: 0.38 + (i % 4) * 0.09,
          color: "#f7f3eb",
          size: 2.3,
        });
      }
    } else if (
      e.kind === "catch" &&
      (isApex || isDynoCatch || e.power > 1.2)
    ) {
      const count = isApex ? 34 : 26;
      for (let i = 0; i < count; i++) {
        const cone = Math.PI * 0.5 + (i / (count - 1) - 0.5) * 2.1;
        const speed = 0.55 + (i % 6) * 0.22;
        this.particles.push({
          p: { ...e.p },
          vel: v(
            Math.cos(cone) * speed + dir.x * 0.32,
            Math.abs(Math.sin(cone)) * speed + 0.34,
          ),
          life: 0.44 + (i % 5) * 0.11,
          color:
            isApex && i % 3 === 0
              ? "#ffd175"
              : i % 2 === 0
                ? "#f7f3eb"
                : "#e8dfd2",
          size: isApex && i % 4 === 0 ? 3.1 : 2.6,
        });
      }
    } else if (
      e.kind === "catch" ||
      e.kind === "slip" ||
      e.kind === "finish"
    ) {
      const count = e.kind === "finish" ? 50 : 16;
      for (let i = 0; i < count; i++) {
        const a = i * 2.399;
        this.particles.push({
          p: { ...e.p },
          vel: v(
            Math.cos(a) * (0.2 + (i % 5) * 0.13),
            Math.sin(a) * 0.6 + 0.3,
          ),
          life: 0.4 + (i % 5) * 0.12,
          color:
            e.kind === "slip"
              ? "#e55938"
              : e.kind === "finish" && i % 4 === 0
                ? "#ffd175"
                : "#f7f3eb",
          size: e.kind === "finish" && i % 4 === 0 ? 3 : 2.5,
        });
      }
    }
    if (this.particles.length > 180) {
      this.particles.splice(0, this.particles.length - 180);
    }
  }
}
