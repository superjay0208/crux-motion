import type { V } from "./math";
export type Hand = "left" | "right";
export const hands: Hand[] = ["left", "right"];
export type Grip = "jug" | "crimp" | "pinch" | "sloper" | "release" | "unknown";
export const gripFits = (grip: Grip, hold: Hold["kind"], curvedSloper = false) =>
  grip === (hold === "sloper" && !curvedSloper ? "jug" : hold);
export type Orientation = "up" | "down" | "side";
export type ArmPose = { upper: number; elbow: number };
export type ArmMotion = ArmPose & {
  upperVelocity: number;
  elbowVelocity: number;
};
export type Intent = {
  target: V;
  grip: Grip;
  ready: boolean;
  orientation: Orientation;
  quality: boolean;
  /** False when only a pose wrist or a previous finger classification is available. */
  gripObserved?: boolean;
  bend: number;
  /** Camera-plane upper-arm direction and relative elbow bend, retargeted from tracked motion. */
  arm?: ArmMotion;
};
export type Inputs = Record<Hand, Intent>;
export type Hold = {
  id: string;
  p: V;
  kind: Exclude<Grip, "release" | "unknown">;
  direction: V;
  radius: number;
  match?: boolean;
  matchOffset?: number;
  finish?: boolean;
  checkpoint?: boolean;
  label?: string;
};
export function holdPatch(hold: Hold, hand: Hand) {
  if (!hold.match) return { center: hold.p, radius: hold.radius };
  const offset = hold.matchOffset ?? 0.09;
  return {
    center: { x: hold.p.x + (hand === "left" ? -offset : offset), y: hold.p.y },
    radius: hold.radius * 0.75,
  };
}
export type Route = {
  id: string;
  revision?: number;
  rehearsal?: boolean;
  twoLines?: boolean;
  handoff?: { rail: string; lip: string; recovery: string };
  sector?: "canyon" | "grotto" | "alpine" | "freerider";
  /** Separate printed lines for boulders with alternative approaches. */
  topoBranches?: string[][];
  name: string;
  subtitle: string;
  hint: string;
  difficulty: string;
  holds: Hold[];
  start: [string, string];
  goal: "none" | "cross" | "flight" | "undercling" | "circuit" | "sloper";
  /** Both launch holds (or the same match hold twice), followed by the first airborne catch. */
  dyno?: { from: [string, string]; to: string; lateral?: -1 | 1 };
  theme: string;
  fallY: number;
};
export type EventKind =
  | "catch"
  | "release"
  | "slip"
  | "launch"
  | "finish"
  | "fall"
  | "checkpoint";
export type ImpactKind = "launch" | "dyno" | "apex" | "finish";
export type SimEvent = {
  id: number;
  tick: number;
  kind: EventKind;
  p: V;
  hand?: Hand;
  power: number;
  message: string;
  impact?: ImpactKind;
  holdId?: string;
  deadpoint?: true;
};
export type ReplayFrame = { tick: number; input: Inputs; supportReset?: true };
export type Replay = {
  version: 1;
  route: string;
  mode: string;
  controller?: "anchors" | "motors";
  curvedSloper?: true;
  frames: ReplayFrame[];
  duration: number;
};
export const initialInputs = (): Inputs => ({
  left: {
    target: { x: -0.12, y: 0.6 },
    grip: "jug",
    ready: true,
    orientation: "up",
    quality: true,
    bend: -1,
  },
  right: {
    target: { x: 0.12, y: 0.6 },
    grip: "jug",
    ready: true,
    orientation: "up",
    quality: true,
    bend: 1,
  },
});
