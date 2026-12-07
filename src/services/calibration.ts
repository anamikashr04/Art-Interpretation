import { CALIBRATION } from '../config';
import type { CalibrationResult, FaceFrame, HeadBaseline } from '../types';
import type { Rect } from './layout';
import { cleanSamples, fitWithModelSelection, headOnly, predictGaze, type GazeModel, type GazeModelKind, type LabelledSample } from './regression';

/**
 * Calibration procedure.
 *
 * The participant looks at a sequence of targets. For each target the app
 * waits for the eyes to settle, then records the real feature vectors coming
 * from the gaze engine. A ridge regression is fitted from features to the
 * target's screen position. A separate set of validation targets (not used in
 * fitting) measures the actual error, which is reported honestly.
 *
 * Targets are concentrated where the painting will be shown (a 3 x 4 grid over
 * the painting) plus three on the reader panel, because a webcam model is most
 * accurate near the points it was fitted on. Validation error is reported for
 * the painting area, which is where gaze selects details.
 *
 * Calibration fails if a target cannot collect enough usable face frames
 * after retries, or if the model cannot be fitted.
 */

export interface FrameSource {
  subscribe(listener: (frame: FaceFrame) => void): () => void;
}

export interface TargetInfo {
  phase: 'calibrate' | 'validate';
  index: number;
  total: number;
  /** Target position in viewport CSS px. */
  x: number;
  y: number;
  state: 'settle' | 'sample';
  attempt: number;
}

export type CalibrationFailure = 'face-lost' | 'fit-failed' | 'aborted';

export class CalibrationError extends Error {
  reason: CalibrationFailure;
  constructor(reason: CalibrationFailure, message: string) {
    super(message);
    this.reason = reason;
  }
}

export interface Pt {
  x: number;
  y: number;
}

/**
 * Calibration and validation targets in CSS px. With a painting rect, most
 * targets cover the painting; otherwise the full-screen grid from config.
 */
export function calibrationTargets(viewport: { width: number; height: number }, focus: Rect | null, C = CALIBRATION): { calibrate: Pt[]; validate: Pt[]; inPainting: boolean[] } {
  const W = viewport.width, H = viewport.height;
  if (!focus) {
    return {
      calibrate: C.points.map((p) => ({ x: p.x * W, y: p.y * H })),
      validate: C.validationPoints.map((p) => ({ x: p.x * W, y: p.y * H })),
      inPainting: C.validationPoints.map(() => true),
    };
  }
  const at = (fx: number, fy: number) => ({ x: focus.x + fx * focus.w, y: focus.y + fy * focus.h });
  const cols = [0.08, 0.5, 0.92];
  const rows = [0.05, 0.35, 0.65, 0.95];
  // Snake order keeps eye movements between dots short.
  const grid = rows.flatMap((fy, r) => (r % 2 ? [...cols].reverse() : cols).map((fx) => at(fx, fy)));
  const panelX = focus.x + focus.w + (W - focus.x - focus.w) / 2;
  const panelX2 = Math.max(panelX, focus.x + focus.w + 0.6 * (W - focus.x - focus.w));
  const panel = [0.85, 0.5, 0.15].map((fy) => ({ x: panelX2, y: fy * H }));
  const validate = [at(0.3, 0.2), at(0.72, 0.28), at(0.5, 0.5), at(0.28, 0.75), at(0.7, 0.8), { x: panelX, y: 0.32 * H }];
  return { calibrate: [...grid, ...panel], validate, inPainting: validate.map((_, i) => i < 5) };
}

export interface CalibrationOutput {
  /** Average head position while calibrating. */
  baseline: HeadBaseline | null;
  model: GazeModel;
  result: CalibrationResult;
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new CalibrationError('aborted', 'Calibration cancelled'));
    const id = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(id);
      reject(new CalibrationError('aborted', 'Calibration cancelled'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/** Collect usable feature vectors for `ms` milliseconds. */
const frameCount = { total: 0, face: 0 };
const poses: HeadBaseline[] = [];

async function collect(src: FrameSource, ms: number, signal: AbortSignal): Promise<number[][]> {
  const out: number[][] = [];
  const unsub = src.subscribe((f) => {
    frameCount.total++;
    if (f.features) {
      frameCount.face++;
      if (f.position) poses.push({ cx: f.position.cx, cy: f.position.cy, size: f.position.size, yaw: f.position.yaw, pitch: f.position.pitch });
      out.push(f.features);
    }
  });
  try {
    await sleep(ms, signal);
  } finally {
    unsub();
  }
  return out;
}

export async function runCalibration(
  src: FrameSource,
  viewport: { width: number; height: number },
  onTarget: (t: TargetInfo) => void,
  signal: AbortSignal,
  overrides: Partial<typeof CALIBRATION> = {},
  focus: Rect | null = null,
  pointing: 'eyes' | 'head' = 'eyes',
): Promise<CalibrationOutput> {
  const C = { ...CALIBRATION, ...overrides };
  frameCount.total = 0;
  frameCount.face = 0;
  poses.length = 0;
  const samples: LabelledSample[] = [];
  const targets = calibrationTargets(viewport, focus, C);
  const pts = targets.calibrate;

  for (let i = 0; i < pts.length; i++) {
    const { x, y } = pts[i];
    let got: number[][] = [];
    for (let attempt = 0; attempt <= C.maxRetriesPerPoint; attempt++) {
      onTarget({ phase: 'calibrate', index: i, total: pts.length, x, y, state: 'settle', attempt });
      await sleep(C.settleMs, signal);
      onTarget({ phase: 'calibrate', index: i, total: pts.length, x, y, state: 'sample', attempt });
      got = await collect(src, C.sampleMs, signal);
      if (got.length >= C.minSamplesPerPoint) break;
    }
    if (got.length < C.minSamplesPerPoint) {
      throw new CalibrationError('face-lost', 'Your face could not be seen clearly during calibration.');
    }
    for (const f of cleanSamples(got)) samples.push({ group: i, features: f, x, y });
  }

  let model: GazeModel;
  try {
    const full = fitWithModelSelection(samples, C.ridgeLambdas).model;
    const head = fitWithModelSelection(samples.map((s) => ({ ...s, features: headOnly(s.features) })), C.ridgeLambdas).model;
    model = { kind: pointing === 'head' ? 'head' : 'eyes', full, head };
  } catch {
    throw new CalibrationError('fit-failed', 'The gaze model could not be fitted.');
  }

  // Validation on targets that were not used for fitting.
  const vpts = targets.validate;
  let errSum = 0;
  let errN = 0;
  let paintSum = 0;
  let paintN = 0;
  const vframes: { f: number[]; x: number; y: number; paint: boolean }[] = [];
  for (let i = 0; i < vpts.length; i++) {
    const { x, y } = vpts[i];
    onTarget({ phase: 'validate', index: i, total: vpts.length, x, y, state: 'settle', attempt: 0 });
    await sleep(C.settleMs, signal);
    onTarget({ phase: 'validate', index: i, total: vpts.length, x, y, state: 'sample', attempt: 0 });
    const got = cleanSamples(await collect(src, C.sampleMs, signal));
    for (const f of got) vframes.push({ f, x, y, paint: !!(focus && targets.inPainting[i]) });
  }
  // Try the eye model, the head model and their average; keep the most accurate.
  let bestKind: GazeModelKind = model.kind;
  let bestErr = Infinity;
  for (const kind of ['eyes', 'head', 'blend'] as GazeModelKind[]) {
    const m = { ...model, kind };
    let s = 0, n = 0, ps = 0, pn = 0;
    for (const v of vframes) {
      const p = predictGaze(m, v.f);
      const e = Math.hypot(p.x - v.x, p.y - v.y);
      s += e; n++;
      if (v.paint) { ps += e; pn++; }
    }
    const err = pn ? ps / pn : n ? s / n : Infinity;
    if (err < bestErr) { bestErr = err; bestKind = kind; errSum = s; errN = n; paintSum = ps; paintN = pn; }
  }
  model = { ...model, kind: bestKind };
  if (errN === 0) {
    throw new CalibrationError('face-lost', 'Your face could not be seen during the accuracy check.');
  }
  // With a painting area, the headline error is the error on the painting.
  const meanErrorPx = paintN ? paintSum / paintN : errSum / errN;
  const n = poses.length;
  const baseline: HeadBaseline | null = n
    ? (['cx', 'cy', 'size', 'yaw', 'pitch'] as const).reduce((b, k) => ({ ...b, [k]: poses.reduce((s, q) => s + q[k], 0) / n }), {} as HeadBaseline)
    : null;
  const diag = Math.hypot(viewport.width, viewport.height);
  return {
    model,
    baseline,
    result: {
      meanErrorPx: Math.round(meanErrorPx),
      meanErrorPct: Math.round((meanErrorPx / diag) * 1000) / 10,
      pointsUsed: pts.length,
      samplesUsed: samples.length,
      faceFramePct: frameCount.total ? Math.round((frameCount.face / frameCount.total) * 100) : 0,
      viewport: { ...viewport },
      paintingErrorPx: paintN ? Math.round(paintSum / paintN) : null,
      targetLayout: focus ? 'painting' : 'screen',
      method: model.kind,
      pointing,
    },
  };
}
