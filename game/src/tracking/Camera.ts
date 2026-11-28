import {
  features,
  classify,
  curvedSloper,
  GestureLatch,
  OneEuro,
  prototype,
  validFeatures,
  type Landmark,
  type Features,
  type Prototypes,
  type ClassScores,
} from "./gestures";
import { IdentityTracker, type Detection } from "./identity";
import { elbowBend } from "./gestures";
import {
  gripFits,
  hands,
  type Hand,
  type Hold,
  type Inputs,
  type Grip,
  type ArmPose,
} from "../core/types";
import { v, dist, clamp, type V } from "../core/math";
import { ReachMapper, ComfortFrame } from "./motion";
import { ArmMirror, armOffset, observedArm } from "./arms";
import { PositionSignal, cameraGrip } from "./upstream";
export type Observation = {
  kind: "result";
  pose: Landmark[];
  detections: Detection[];
  t: number;
  width: number;
  height: number;
  inferenceMs: number;
  sequence: number;
};
export type Calibration = {
  version: 1;
  controlRevision?: 2;
  prototypes: Prototypes;
  span: number;
  reach: number;
  mirrorLabels: boolean;
  provider: string;
  motionGain?: number;
  usePersonalGrips?: boolean;
  assistedGrips?: boolean;
  comfortGain?: number;
  armMode?: "anchors" | "mirror" | "reach";
  armGain?: number;
  orientations?: Partial<Record<"down" | "side", number[]>>;
};
// Normalized full-frame wrist bounds, also used to draw the return guide.
export const returnGuide = { left: 0.04, right: 0.96, top: 0.06, bottom: 0.96 };

export class Camera {
  mapper = new ReachMapper();
  comfort = new ComfortFrame();
  arms = { left: new ArmMirror(), right: new ArmMirror() };
  private targets = { left: v(-0.12, 0.6), right: v(0.12, 0.6) };
  get maxFrameAgeMs() {
    return Math.max(300, Math.min(550, this.inferenceMs * 3 + 60));
  }
  get assistedGrips() {
    return !!this.calibration.assistedGrips;
  }
  acceptsGrip(grip: Grip, hold: Hold["kind"]) {
    return this.assistedGrips && (hold !== "sloper" || !this.curvedSloper)
      ? grip !== "release" && grip !== "unknown"
      : gripFits(grip, hold, this.curvedSloper);
  }
  curvedSloper = false;
  sloperScore = { left: 0, right: 0 };
  private bendHint = { left: -1, right: 1 };
  worker: Worker | null = null;
  stream: MediaStream | null = null;
  ready = false;
  busy = false;
  running = false;
  provider = "paired";
  sequence = 0;
  lastResult = 0;
  lastVideo = -1;
  latencies: number[] = [];
  inferenceMs = 0;
  fps = 0;
  private lastT = 0;
  identity = new IdentityTracker();
  latches = { left: new GestureLatch(), right: new GestureLatch() };
  filters = {
    left: [new OneEuro(), new OneEuro()],
    right: [new OneEuro(), new OneEuro()],
  };
  calibration: Calibration = {
    version: 1,
    controlRevision: 2,
    armMode: "anchors",
    prototypes: {},
    span: 0.23,
    reach: 0.44,
    mirrorLabels: false,
    provider: "paired",
    assistedGrips: false,
  };
  observation: Observation | null = null;
  assigned: Partial<Record<Hand, Detection>> = {};
  currentFeatures: Partial<Record<Hand, Features>> = {};
  gripScores: Partial<Record<Hand, ReturnType<typeof cameraGrip>["scores"]>> =
    {};
  classScores: Record<Hand, ClassScores> = {
    left: { jug: 0, crimp: 0, pinch: 0, release: 0 },
    right: { jug: 0, crimp: 0, pinch: 0, release: 0 },
  };
  delegate = "CPU";
  private positionFilters = {
    left: [new PositionSignal(), new PositionSignal()],
    right: [new PositionSignal(), new PositionSignal()],
  };
  grips: Record<Hand, Grip> = { left: "unknown", right: "unknown" };
  currentInput: Inputs | null = null;
  frameEdge: Record<Hand, boolean> = { left: false, right: false };
  resetSafe = { left: false, right: false };
  positionSpeed = { left: 0, right: 0 };
  private edgeSince: Partial<Record<Hand, number>> = {};
  private prevShape: Partial<
    Record<Hand, { openness: number; curl: number; t: number }>
  > = {};
  private previousPosition: Partial<Record<Hand, { p: V; t: number }>> = {};
  private readyContinuity: Partial<Record<Hand, { grip: Grip; t: number }>> =
    {};
  private lastOrientation: Record<Hand, "up" | "down" | "side"> = {
    left: "up",
    right: "up",
  };
  centerCount = 0;
  recognition: Record<
    Hand,
    { candidate: Grip; score: number; reason: string }
  > = {
    left: { candidate: "unknown", score: 0, reason: "Waiting for hand" },
    right: { candidate: "unknown", score: 0, reason: "Waiting for hand" },
  };
  onInput: (input: Inputs) => void = () => {};
  onStatus: (message: string) => void = () => {};
  onObservation: () => void = () => {};
  onLost: () => void = () => {};
  private raf = 0;
  private vfc = 0;
  private pendingFrame = false;
  private epoch = 0;
  constructor(
    readonly video: HTMLVideoElement = document.createElement("video"),
  ) {
    this.video.autoplay = true;
    this.video.muted = true;
    this.video.playsInline = true;
    try {
      const saved = JSON.parse(
        localStorage.getItem("crux-motion:calibration") || "null",
      );
      if (saved?.version === 1 && saved.reach > 0.05 && saved.reach < 2) {
        // Strip legacy "sloper" prototype from old calibrations.
        const hadSloper = !!saved.prototypes && "sloper" in saved.prototypes;
        if (hadSloper) delete saved.prototypes.sloper;
        this.calibration = {
          ...this.calibration,
          ...saved,
          controlRevision: 2,
          // Old saved mirror settings otherwise silently keep returning players
          // on the broken motor path even after refreshing the new default.
          armMode:
            saved.controlRevision === 2 &&
            ["anchors", "mirror", "reach"].includes(saved.armMode)
              ? saved.armMode
              : "anchors",
        };
        if (saved.controlRevision !== 2 || hadSloper)
          localStorage.setItem(
            "crux-motion:calibration",
            JSON.stringify(this.calibration),
          );
      }
    } catch {}
  }
  async start(provider = "paired", deviceId = "") {
    this.stop();
    const epoch = ++this.epoch;
    this.provider = provider;
    this.onStatus("Opening your camera…");
    try {
      const video = {
          width: { ideal: 1280 },
          height: { ideal: 960 },
          // Prefer an uncropped camera mode where the browser offers one.
          resizeMode: { ideal: "none" },
          frameRate: { ideal: 30 },
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      };
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video });
      if (epoch !== this.epoch) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      this.video.srcObject = stream;
      await this.video.play();
      stream.getVideoTracks()[0].onended = () => {
        this.onStatus("Camera disconnected. Reconnect to continue.");
        this.onLost();
      };
      this.running = true;
      this.onStatus("Loading local hand and pose models…");
      await this.loadWorker();
      if (epoch !== this.epoch) return;
      this.ready = true;
      this.onStatus(
        "Camera ready. Keep shoulders, elbows and both hands visible.",
      );
      this.loop();
    } catch (e) {
      if (epoch !== this.epoch) return;
      this.stop();
      const name = e instanceof Error ? e.name : "";
      this.onStatus(
        name === "NotAllowedError"
          ? "Camera permission was declined. Enable it in your browser to use camera controls."
          : name === "NotFoundError"
            ? "No camera found. Connect a webcam or use practice controls."
            : name === "NotReadableError"
              ? "The camera is busy. Close the app using it and retry."
              : `Camera could not start: ${e instanceof Error ? e.message : e}`,
      );
      throw e;
    }
  }
  private loadWorker() {
    return new Promise<void>((resolve, reject) => {
      const worker = new Worker(
        new URL(
          "tracking.worker.js",
          new URL(import.meta.env.BASE_URL, location.href),
        ),
      );
      this.worker = worker;
      const timeout = setTimeout(
        () => reject(new Error("Model loading timed out. Retry the camera.")),
        45000,
      );
      worker.onerror = (e) => {
        clearTimeout(timeout);
        reject(new Error(e.message));
        this.onLost();
      };
      worker.onmessage = ({ data }) => {
        if (data.kind === "ready") {
          this.delegate = data.delegate ?? "CPU";
          clearTimeout(timeout);
          resolve();
        } else if (data.kind === "skipped") {
          this.busy = false;
          if (this.pendingFrame) this.captureFrame();
        } else if (data.kind === "error") {
          clearTimeout(timeout);
          this.busy = false;
          this.onStatus(data.message);
          this.onLost();
          reject(new Error(data.message));
        } else if (data.kind === "result") {
          this.busy = false;
          this.process(data);
          if (this.pendingFrame) this.captureFrame();
        }
      };
      worker.postMessage({
        kind: "init",
        provider: this.provider,
        base: new URL(import.meta.env.BASE_URL, location.href).href,
      });
    });
  }
  private scheduleLoop() {
    if (!this.running) return;
    const video = this.video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
    };
    if (typeof video.requestVideoFrameCallback === "function") {
      this.vfc = video.requestVideoFrameCallback(this.loop);
    } else {
      this.raf = requestAnimationFrame(this.loop);
    }
  }
  private loop = () => {
    if (!this.running) return;
    this.scheduleLoop();
    this.captureFrame();
  };
  private captureFrame() {
    if (
      !this.running ||
      !this.ready ||
      this.video.readyState < 2 ||
      this.video.currentTime === this.lastVideo
    )
      return;
    if (this.busy) {
      this.pendingFrame = true;
      return;
    }
    this.pendingFrame = false;
    this.busy = true;
    this.lastVideo = this.video.currentTime;
    const t = performance.now(),
      epoch = this.epoch,
      rawW = this.video.videoWidth,
      rawH = this.video.videoHeight,
      downscale = rawW > 640,
      targetW = downscale ? 640 : rawW,
      targetH = downscale
        ? Math.max(1, Math.round((rawH * 640) / rawW))
        : rawH;
    (downscale
      ? createImageBitmap(this.video, {
          resizeWidth: targetW,
          resizeHeight: targetH,
          resizeQuality: "low",
        })
      : createImageBitmap(this.video)
    )
      .then((frame) => {
        if (epoch !== this.epoch || !this.worker) {
          frame.close();
          return;
        }
        this.worker.postMessage(
          {
            kind: "frame",
            frame,
            t,
            sequence: ++this.sequence,
            width: targetW,
            height: targetH,
          },
          [frame],
        );
      })
      .catch(() => {
        if (epoch === this.epoch) {
          this.busy = false;
          this.onLost();
        }
      });
  }
  process(o: Observation) {
    this.observation = o;
    this.inferenceMs = o.inferenceMs;
    this.lastResult = performance.now();
    this.latencies.push(this.lastResult - o.t);
    if (this.latencies.length > 300) this.latencies.shift();
    if (this.lastT)
      this.fps = 0.85 * this.fps + (0.15 * 1000) / (o.t - this.lastT);
    this.lastT = o.t;
    const raw = this.identity.assign(o.detections, o.pose, o.t);
    const assigned = this.calibration.mirrorLabels
      ? { left: raw.right, right: raw.left }
      : raw;
    this.assigned = assigned;
    const input = {} as Inputs;
    const handEval = {} as Record<
      Hand,
      {
        poseSide: Hand;
        d: Detection | undefined;
        s: Landmark | undefined;
        anchorsMode: boolean;
        f: Features;
        found: { grip: Grip; score: number };
        rapidUncurl: boolean;
      }
    >;
    for (const side of hands) {
      const poseSide = this.calibration.mirrorLabels
        ? side === "left"
          ? "right"
          : "left"
        : side;
      const d = assigned[side],
        s = o.pose[poseSide === "left" ? 11 : 12];
      const anchorsMode =
        !this.calibration.armMode || this.calibration.armMode === "anchors";
      const gripResult = cameraGrip(
        d,
        side,
        o.width,
        o.height,
        this.calibration.usePersonalGrips === false
          ? {}
          : this.calibration.prototypes,
        this.latches[side].grip,
      );
      const f = gripResult.features;
      this.gripScores[side] = gripResult.scores;
      this.classScores[side] = { ...gripResult.classes };
      this.currentFeatures[side] = f;
      const baseFound = anchorsMode
        ? gripResult.found
        : classify(
            f,
            this.calibration.usePersonalGrips === false
              ? {}
              : this.calibration.prototypes,
            this.latches[side].grip,
          );
      const rawFound = this.curvedSloper ? curvedSloper(f, baseFound) : baseFound;
      const rawCurl =
        f.length >= 4 ? (f[0] + f[1] + f[2] + f[3]) / 4 : 0;
      let found: { grip: Grip; score: number } =
        this.calibration.assistedGrips &&
        rawFound.grip === "unknown" &&
        validFeatures(f) &&
        (gripResult.scores
          ? gripResult.scores.open < 0.62 && gripResult.scores.openness < 0.62
          : rawCurl > 0.24)
          ? { grip: "jug" as Grip, score: Math.max(rawFound.score, 0.76) }
          : rawFound;
      this.sloperScore[side] = found.grip === "sloper" ? found.score : 0;
      if (found.grip === "sloper") this.classScores[side].release = 0;
      let rapidUncurl = false;
      if (d && gripResult.scores) {
        const openness = gripResult.scores.openness;
        const curl =
          (gripResult.scores.curl[1] +
            gripResult.scores.curl[2] +
            gripResult.scores.curl[3] +
            gripResult.scores.curl[4]) /
          4;
        const minPinch = validFeatures(f)
          ? Math.min(f[9] ?? 1, f[18] ?? f[9] ?? 1)
          : 0;
        const clawScore =
          validFeatures(f) && f.length >= 18
            ? gripResult.classes.crimp
            : gripResult.scores.claw;
        const prev = this.prevShape[side];
        const dt = prev ? o.t - prev.t : 0;
        const heldGrip =
          this.latches[side].grip === "jug" ||
          this.latches[side].grip === "crimp" ||
          this.latches[side].grip === "pinch" ||
          this.latches[side].grip === "sloper";
        if (
          prev &&
          (!this.curvedSloper || found.grip === "release") &&
          dt >= 10 &&
          dt <= 180 &&
          heldGrip &&
          openness - prev.openness >= 0.17 &&
          openness >= 0.45 &&
          prev.curl - curl >= 0.12 &&
          minPinch >= 0.45 &&
          clawScore < 0.48
        ) {
          rapidUncurl = true;
          found = { grip: "release", score: Math.max(found.score, 0.9) };
          this.classScores[side].release = Math.max(
            this.classScores[side].release,
            found.score,
          );
        }
        if (!prev || o.t !== prev.t) {
          this.prevShape[side] = { openness, curl, t: o.t };
        }
      }
      handEval[side] = { poseSide, d, s, anchorsMode, f, found, rapidUncurl };
    }
    const dualRelease =
      handEval.left.found.grip === "release" &&
      handEval.left.found.score >= 0.68 &&
      handEval.right.found.grip === "release" &&
      handEval.right.found.score >= 0.68;
    for (const side of hands) {
      const { poseSide, d, s, anchorsMode, f, found, rapidUncurl } =
        handEval[side];
      const fastTransition = rapidUncurl || dualRelease;
      let grip = this.latches[side].update(
        found.grip,
        found.score,
        o.t,
        fastTransition,
      );
      const poseWrist = o.pose[poseSide === "left" ? 15 : 16];
      const rawWrist =
        d &&
        d.points.length === 21 &&
        Number.isFinite(d.points[0].x + d.points[0].y)
          ? d.points[0]
          : poseWrist &&
              (poseWrist.visibility ?? 0) > 0.38 &&
              Number.isFinite(poseWrist.x + poseWrist.y)
            ? poseWrist
            : null;
      const wrist = rawWrist
        ? {
            ...rawWrist,
            x: clamp(rawWrist.x, 0.005, 0.995),
            y: clamp(rawWrist.y, 0.005, 0.995),
          }
        : null;
      // Losing finger classification must not stop otherwise well-tracked arms.
      const elbow = o.pose[poseSide === "left" ? 13 : 14];
      if (elbow && s && wrist)
        this.bendHint[side] = elbowBend(s, elbow, wrist, this.bendHint[side]);
      const armSource = wrist
        ? observedArm(poseSide, o.pose, wrist, o.width, o.height)
        : null;
      if (armSource)
        armSource.elbow = this.bendHint[side] * Math.abs(armSource.elbow);
      const mirrorMode = this.calibration.armMode === "mirror";
      const quality =
        !!wrist &&
        !!s &&
        (s.visibility ?? 1) > 0.5 &&
        (!mirrorMode || !!armSource);
      if (
        !quality ||
        rapidUncurl ||
        found.grip === "release" ||
        grip === "release"
      )
        delete this.readyContinuity[side];
      const prevContinuity = this.readyContinuity[side];
      if (
        prevContinuity &&
        (o.t < prevContinuity.t || o.t - prevContinuity.t > 260)
      )
        delete this.readyContinuity[side];
      const activeContinuity = this.readyContinuity[side];
      if (
        activeContinuity &&
        quality &&
        validFeatures(f) &&
        found.grip === activeContinuity.grip &&
        found.score >= 0.4
      ) {
        this.latches[side].grip = activeContinuity.grip;
        grip = activeContinuity.grip;
      }
      const directReady =
        validFeatures(f) &&
        grip === found.grip &&
        grip !== "release" &&
        grip !== "unknown";
      let effectiveGrip = grip;
      let ready = directReady;
      if (directReady && quality) {
        this.readyContinuity[side] = { grip, t: o.t };
      } else if (
        activeContinuity &&
        quality &&
        (!d || !validFeatures(f) || found.grip === "unknown")
      ) {
        effectiveGrip = activeContinuity.grip;
        ready = true;
      }
      this.grips[side] = effectiveGrip;
      const p = d?.points || [];
      if (quality && wrist) {
        const absolute = this.mapper.map(
          poseSide,
          o.pose,
          wrist,
          o.width,
          o.height,
          this.calibration.motionGain ?? 1.3,
        );
        const requested =
          this.comfort.map(
            side,
            this.mapper.rawPosition[poseSide],
            mirrorMode
              ? (this.calibration.armGain ?? 1.8)
              : (this.calibration.comfortGain ?? 2.1),
            anchorsMode,
          ) ?? absolute;
        const rawPosition = this.mapper.rawPosition[poseSide],
          previous = this.previousPosition[side],
          elapsed = previous ? (o.t - previous.t) / 1000 : 0;
        const speed =
          previous && elapsed > 0 && elapsed < 0.3
            ? (dist(rawPosition, previous.p) * 0.745) / elapsed
            : 0;
        const decay =
          elapsed > 0 ? Math.pow(0.5, clamp(elapsed / 0.05, 1, 10)) : 0.5;
        this.positionSpeed[side] =
          decay * this.positionSpeed[side] + (1 - decay) * speed;
        this.previousPosition[side] = { p: { ...rawPosition }, t: o.t };
        const filters = anchorsMode
          ? this.positionFilters[side]
          : this.filters[side];
        this.targets[side] = v(
          filters[0].update(requested.x, o.t),
          filters[1].update(requested.y, o.t),
        );
      } else {
        this.positionSpeed[side] *= 0.5;
      }
      const atExtremeEdge =
        !!wrist &&
        (wrist.x < 0.018 ||
          wrist.x > 0.982 ||
          wrist.y < 0.018 ||
          wrist.y > 0.988);
      if (atExtremeEdge) {
        if (
          this.edgeSince[side] === undefined ||
          o.t < this.edgeSince[side]!
        ) {
          this.edgeSince[side] = o.t;
        }
        const sustained =
          o.t - this.edgeSince[side]! >= 650 &&
          this.positionSpeed[side] < 0.4;
        this.frameEdge[side] = this.frameEdge[side] || sustained;
      } else {
        delete this.edgeSince[side];
        this.frameEdge[side] = false;
      }
      // A larger return zone provides hysteresis: do not repeatedly resume at
      // the same boundary that paused the climb. Grip readiness is checked separately.
      this.resetSafe[side] =
        !!wrist &&
        quality &&
        wrist.x >= returnGuide.left && wrist.x <= returnGuide.right &&
        wrist.y >= returnGuide.top && wrist.y <= returnGuide.bottom;
      this.recognition[side] = {
        candidate: found.grip,
        score: found.score,
        reason: !wrist
          ? "Hand position hidden"
          : !s || (s.visibility ?? 1) <= 0.5
            ? "Shoulder hidden"
            : mirrorMode && !armSource
              ? "Elbow hidden · show the whole upper arm"
              : !d || !validFeatures(f)
                ? "Arm tracked · show fingers to catch"
                : found.grip === "unknown"
                  ? "Shape unclear — hold steady"
                  : effectiveGrip !== found.grip
                    ? "Confirming shape"
                    : "Recognized",
      };
      const target = { ...this.targets[side] };
      const armMotion = this.arms[side].observe(armSource, o.t, target);
      let orientation: "up" | "down" | "side" = p.length
        ? p[9].y > p[0].y + 0.025
          ? "down"
          : Math.abs(p[9].x - p[0].x) > 0.08
            ? "side"
            : "up"
        : this.lastOrientation[side];
      if (p.length && this.calibration.orientations) {
        const ray = orientationFeatures(p, o.width, o.height);
        const matches = Object.entries(this.calibration.orientations)
          .map(([name, mean]) => ({
            name,
            score: ray.reduce((s, x, i) => s + x * mean![i], 0),
          }))
          .sort((a, b) => b.score - a.score);
        if (matches[0]?.score > 0.88)
          orientation = matches[0].name as "down" | "side";
      }
      if (p.length) this.lastOrientation[side] = orientation;
      const bend = this.bendHint[side];
      input[side] = {
        target: mirrorMode && armMotion ? armOffset(armMotion) : target,
        grip: effectiveGrip,
        ready,
        orientation,
        quality,
        gripObserved: directReady || (grip === "release" && found.grip === "release"),
        bend: bend || (side === "left" ? -1 : 1),
        ...(mirrorMode && this.arms[side].motion
          ? {
              arm: armMotion ?? {
                ...this.arms[side].motion!,
                upperVelocity: 0,
                elbowVelocity: 0,
              },
            }
          : {}),
      };
    }
    this.currentInput = input;
    this.onInput(input);
    this.onObservation();
  }
  capture(grip: keyof ClassScores, samples: Features[]) {
    if (samples.length < 8)
      throw new Error(
        "Keep both hands visible and hold the shape steady, then try again.",
      );
    this.calibration.prototypes[grip] = prototype(samples);
    this.calibration.usePersonalGrips = true;
    this.save();
  }
  assistDynoFlight(dynoVector: V): boolean {
    const raw = {
      left: this.mapper.rawPosition[
        this.calibration.mirrorLabels ? "right" : "left"
      ],
      right:
        this.mapper.rawPosition[
          this.calibration.mirrorLabels ? "left" : "right"
        ],
    };
    return this.comfort.assistDynoFlight(raw, dynoVector);
  }
  recenter(
    anchors: Record<Hand, V>,
    poses?: Record<Hand, ArmPose>,
    held?: Record<Hand, boolean>,
  ) {
    this.centerCount++;
    this.readyContinuity = {};
    this.edgeSince = {};
    this.frameEdge = { left: false, right: false };
    const anchorsMode =
      !this.calibration.armMode || this.calibration.armMode === "anchors";
    const raw = {
      left: this.mapper.rawPosition[
        this.calibration.mirrorLabels ? "right" : "left"
      ],
      right:
        this.mapper.rawPosition[
          this.calibration.mirrorLabels ? "left" : "right"
        ],
    };
    const mappedAnchors =
      poses && this.calibration.armMode === "mirror"
        ? { left: armOffset(poses.left), right: armOffset(poses.right) }
        : { left: { ...anchors.left }, right: { ...anchors.right } };
    if (held && anchorsMode) {
      for (const side of hands) {
        const a = mappedAnchors[side];
        if (!held[side] && (a.y < 0.15 || Math.hypot(a.x, a.y) > 0.68)) {
          mappedAnchors[side] = v(side === "left" ? -0.18 : 0.18, 0.42);
        }
      }
    }
    this.comfort.rebase(raw, mappedAnchors);
    this.mapper.lock();
    for (const side of hands) {
      if (poses && this.calibration.armMode === "mirror") {
        this.arms[side].rebase(poses[side], this.observation?.t ?? 0);
        if (this.currentInput)
          this.currentInput[side].arm = this.arms[side].motion!;
      } else {
        this.arms[side].clear();
        if (this.currentInput) delete this.currentInput[side].arm;
      }
      this.targets[side] = { ...mappedAnchors[side] };
      this.filters[side] = [new OneEuro(), new OneEuro()];
      this.positionFilters[side] = [new PositionSignal(), new PositionSignal()];
      this.positionFilters[side][0].update(
        mappedAnchors[side].x,
        this.observation?.t ?? 0,
      );
      this.positionFilters[side][1].update(
        mappedAnchors[side].y,
        this.observation?.t ?? 0,
      );
      if (this.currentInput)
        this.currentInput[side].target = { ...mappedAnchors[side] };
    }
  }
  clearCenter() {
    this.comfort.clear();
    for (const side of hands) this.arms[side].clear();
    this.mapper.unlock();
  }
  save() {
    this.calibration.provider = this.provider;
    try {
      localStorage.setItem(
        "crux-motion:calibration",
        JSON.stringify(this.calibration),
      );
    } catch {
      this.onStatus(
        "Calibration works for this session; browser storage is unavailable.",
      );
    }
  }
  resetFilters() {
    this.previousPosition = {};
    this.positionSpeed = { left: 0, right: 0 };
    this.readyContinuity = {};
    this.edgeSince = {};
    this.prevShape = {};
    this.frameEdge = { left: false, right: false };
    this.lastOrientation = { left: "up", right: "up" };
    this.identity.reset();
    for (const side of hands) {
      this.latches[side].reset();
      this.positionFilters[side] = [new PositionSignal(), new PositionSignal()];
      this.filters[side] = [new OneEuro(), new OneEuro()];
    }
  }
  stop() {
    this.epoch++;
    this.running = false;
    this.ready = false;
    this.busy = false;
    this.pendingFrame = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    const video = this.video as HTMLVideoElement & {
      cancelVideoFrameCallback?: (id: number) => void;
    };
    if (this.vfc && typeof video.cancelVideoFrameCallback === "function")
      video.cancelVideoFrameCallback(this.vfc);
    this.vfc = 0;
    this.worker?.terminate();
    this.worker = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.lastResult = 0;
    this.lastVideo = -1;
    this.lastT = 0;
    this.currentInput = null;
    this.mapper.reset();
    this.comfort.clear();
    for (const side of hands) this.arms[side].clear();
    this.grips = { left: "unknown", right: "unknown" };
    this.sloperScore = { left: 0, right: 0 };
    this.classScores = {
      left: { jug: 0, crimp: 0, pinch: 0, release: 0 },
      right: { jug: 0, crimp: 0, pinch: 0, release: 0 },
    };
    this.resetFilters();
  }
}
export function orientationFeatures(
  p: Landmark[],
  width: number,
  height: number,
) {
  const ray = [
      Math.abs(p[9].x - p[0].x) * width,
      (p[9].y - p[0].y) * height,
      ((p[9].z || 0) - (p[0].z || 0)) * width,
    ],
    length = Math.hypot(...ray) || 1;
  return ray.map((x) => x / length);
}
