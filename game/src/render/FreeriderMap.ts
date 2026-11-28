import type { Route } from "../core/types";

// Ordered landmarks on the 2017 ascent. The drawing uses editorial coordinates,
// independent of both the wall simulation and geographic position.
const landmarks = [
  { id: "motion-13", line: "M50 123 L53 116 L63 110 L60 101 L56 99", note: "On the second Freeblast slab, Honnold moved right onto a buttress and traversed left to rejoin the line." },
  { id: "motion-14", line: "M65 88 L63 93 L49 91 L44 93 L45 83", note: "A polished downclimb led into the leftward traverse to Hollow Flake." },
  { id: "motion-15", line: "M45 78 L49 75 L47 70 L49 63 L52 59", note: "Honnold entered the Monster low, following a crack that widened into the offwidth." },
  { id: "motion-16", line: "M57 54 L59 50 L55 47 L52 47 L55 41", note: "On pitch 23, Honnold used the rehearsed foot sequence at the Boulder Problem. Here, a wide hand transfer stands in for the kick." },
  { id: "motion-17", line: "M60 35 L58 30 L60 25 L64 23 L67 20", note: "Above the Boulder Problem, Honnold linked the Enduro Corner into the traverse toward the Round Table." },
] as const;

export function wallNote(route: Route) {
  return landmarks.find(section => section.id === route.id)?.note;
}

export class FreeriderMap {
  private current?: Route;
  private segment?: SVGPathElement;
  private marker?: SVGCircleElement;
  private lastFraction = -1;
  private length = 0;

  constructor(private host: HTMLElement, private routes: Route[]) {}

  select(route: Route) {
    if (this.current === route) return;
    this.current = route;
    const stage = landmarks.findIndex(l => l.id === route.id);
    this.host.hidden = stage < 0;
    this.segment = undefined;
    if (stage < 0) return;
    const paths = landmarks.map((s, i) =>
      `<path data-section="${s.id}" d="${s.line}" class="fr-line${i === stage ? " current" : ""}" />`).join("");
    const rows = landmarks.map((s, i) => {
      const y = 103 - i * 19;
      const end = [[56,99],[45,83],[52,59],[55,41],[67,20]][i];
      const name = this.routes.find(r => r.id === s.id)!.name;
      return `<g class="fr-station${i === stage ? " current" : ""}"><path d="M${end[0]} ${end[1]} L87 ${end[1]} L100 ${y} H110"/><circle cx="${end[0]}" cy="${end[1]}" r="2.2"/><text x="116" y="${y + 3}"><tspan>0${i + 1}</tspan>　${name}</text></g>`;
    }).join("");
    this.host.innerHTML = `<div class="fr-map-title"><strong>Alex Honnold’s path</strong><span>Freerider · 2017</span></div>
      <svg viewBox="0 0 258 130" role="img" aria-label="Freerider on El Capitan. Section ${stage+1} of 5, ${route.name}.">
      <path fill="#d9ccb1" d="M0 124 L13 96 22 84 28 47 40 17 52 13 60 8 78 6 94 13 102 29 107 53 103 69 92 85 84 107 76 124Z"/>
      <path fill="#b9b19c" d="M13 118 L28 71 40 17 42 37 37 62 41 59 35 87 30 92 25 114Z M76 124 L88 81 92 60 99 41 94 13 102 29 107 53 103 69 92 85 84 107Z"/>
      <path d="M39 111 L42 103 M29 99 L34 86 37 81 M68 83 L75 56 73 49 83 24 M34 62 L40 39 M79 99 L84 82" fill="none" stroke="#98917d" stroke-width=".8"/>
      <path class="fr-approach" d="M56 99 L64 95 65 88 M45 83 L45 78 M52 59 L57 54 M55 41 L60 35 M67 20 L70 16 69 12 76 7"/>
      ${paths}${rows}<circle class="fr-you" r="3.4"/><circle cx="119" cy="121" r="2.7" class="fr-you-key"/><text x="126" y="123" class="fr-caption">YOU · SCHEMATIC</text></svg>`;
    this.segment = this.host.querySelector<SVGPathElement>(".fr-line.current")!;
    this.marker = this.host.querySelector<SVGCircleElement>(".fr-you")!;
    this.length = this.segment.getTotalLength();
    this.lastFraction = -1;
    this.progress(0);
  }

  progress(fraction: number) {
    if (!this.segment || !this.marker || fraction === this.lastFraction) return;
    const point = this.segment.getPointAtLength(this.length * fraction);
    this.marker.setAttribute("cx", String(point.x));
    this.marker.setAttribute("cy", String(point.y));
    this.lastFraction = fraction;
  }
}
