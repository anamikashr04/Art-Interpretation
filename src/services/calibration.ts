import { CALIBRATION } from '../config';
import type { CalibrationResult, FaceFrame } from '../types';
import { fitWithModelSelection, predict, type LabelledSample, type RidgeModel } from './regression';

/**
 * Calibration procedure.
 *
 * The participant looks at a sequence of targets. For each target the app
 * waits for the eyes to settle, then records the real feature vectors coming
 * from the gaze engine. A ridge regression is fitted from features to the
 * target's screen position. A separate set of validation targets (not used in
 * fitting) measures the actual error, which is reported honestly.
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

export interface CalibrationOutput {
  model: RidgeModel;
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

async function collect(src: FrameSource, ms: number, signal: AbortSignal): Promise<number[][]> {
  const out: number[][] = [];
  const unsub = src.subscribe((f) => {
    frameCount.total++;
    if (f.features) {
      frameCount.face++;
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
): Promise<CalibrationOutput> {
  const C = { ...CALIBRATION, ...overrides };
  frameCount.total = 0;
  frameCount.face = 0;
  const samples: LabelledSample[] = [];
  const pts = C.points;

  for (let i = 0; i < pts.length; i++) {
    const x = pts[i].x * viewport.width;
    const y = pts[i].y * viewport.height;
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
    for (const f of got) samples.push({ group: i, features: f, x, y });
  }

  let model: RidgeModel;
  try {
    model = fitWithModelSelection(samples, C.ridgeLambdas).model;
  } catch {
    throw new CalibrationError('fit-failed', 'The gaze model could not be fitted.');
  }

  // Validation on targets that were not used for fitting.
  const vpts = C.validationPoints;
  let errSum = 0;
  let errN = 0;
  for (let i = 0; i < vpts.length; i++) {
    const x = vpts[i].x * viewport.width;
    const y = vpts[i].y * viewport.height;
    onTarget({ phase: 'validate', index: i, total: vpts.length, x, y, state: 'settle', attempt: 0 });
    await sleep(C.settleMs, signal);
    onTarget({ phase: 'validate', index: i, total: vpts.length, x, y, state: 'sample', attempt: 0 });
    const got = await collect(src, C.sampleMs, signal);
    for (const f of got) {
      const p = predict(model, f);
      errSum += Math.hypot(p.x - x, p.y - y);
      errN++;
    }
  }
  if (errN === 0) {
    throw new CalibrationError('face-lost', 'Your face could not be seen during the accuracy check.');
  }
  const meanErrorPx = errSum / errN;
  const diag = Math.hypot(viewport.width, viewport.height);
  return {
    model,
    result: {
      meanErrorPx: Math.round(meanErrorPx),
      meanErrorPct: Math.round((meanErrorPx / diag) * 1000) / 10,
      pointsUsed: pts.length,
      samplesUsed: samples.length,
      faceFramePct: frameCount.total ? Math.round((frameCount.face / frameCount.total) * 100) : 0,
      viewport: { ...viewport },
    },
  };
}
