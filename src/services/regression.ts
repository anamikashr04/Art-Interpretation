/**
 * Ridge regression from eye/head features to screen coordinates.
 * Features are standardised using calibration statistics; the intercept
 * is not penalised. Two independent outputs (x and y) share the design matrix.
 */

export interface RidgeModel {
  mean: number[];
  std: number[];
  wx: number[];
  wy: number[];
  bx: number;
  by: number;
  lambda: number;
}

/** Solve A x = b for symmetric positive-definite A (Gaussian elimination with partial pivoting). */
export function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const piv = M[c][c];
    if (Math.abs(piv) < 1e-12) throw new Error('Singular system');
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / piv;
      if (f === 0) continue;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

function stats(X: number[][]) {
  const d = X[0].length;
  const mean = new Array(d).fill(0);
  const std = new Array(d).fill(0);
  for (const row of X) for (let j = 0; j < d; j++) mean[j] += row[j];
  for (let j = 0; j < d; j++) mean[j] /= X.length;
  for (const row of X) for (let j = 0; j < d; j++) std[j] += (row[j] - mean[j]) ** 2;
  for (let j = 0; j < d; j++) std[j] = Math.sqrt(std[j] / X.length) || 1;
  return { mean, std };
}

export function fitRidge(X: number[][], yx: number[], yy: number[], lambda: number): RidgeModel {
  if (X.length === 0) throw new Error('No training samples');
  const { mean, std } = stats(X);
  const Z = X.map((row) => row.map((v, j) => (v - mean[j]) / std[j]));
  const d = Z[0].length;
  const mx = yx.reduce((a, b) => a + b, 0) / yx.length;
  const my = yy.reduce((a, b) => a + b, 0) / yy.length;
  const A: number[][] = Array.from({ length: d }, () => new Array(d).fill(0));
  const bx = new Array(d).fill(0);
  const by = new Array(d).fill(0);
  for (let i = 0; i < Z.length; i++) {
    const z = Z[i];
    for (let a = 0; a < d; a++) {
      bx[a] += z[a] * (yx[i] - mx);
      by[a] += z[a] * (yy[i] - my);
      for (let b = a; b < d; b++) A[a][b] += z[a] * z[b];
    }
  }
  for (let a = 0; a < d; a++) {
    for (let b = 0; b < a; b++) A[a][b] = A[b][a];
    A[a][a] += lambda * Z.length;
  }
  return { mean, std, wx: solve(A, bx), wy: solve(A, by), bx: mx, by: my, lambda };
}

export function predict(model: RidgeModel, f: number[]): { x: number; y: number } {
  let x = model.bx;
  let y = model.by;
  for (let j = 0; j < f.length; j++) {
    const z = (f[j] - model.mean[j]) / model.std[j];
    x += model.wx[j] * z;
    y += model.wy[j] * z;
  }
  return { x, y };
}

export interface LabelledSample {
  /** Index of the calibration target the sample belongs to. */
  group: number;
  features: number[];
  x: number;
  y: number;
}

/**
 * Choose the ridge penalty by leave-one-target-out cross-validation, then
 * fit on all samples. Returns the model and the cross-validated mean error (px).
 */
export function fitWithModelSelection(samples: LabelledSample[], lambdas: number[]): { model: RidgeModel; cvErrorPx: number } {
  const groups = [...new Set(samples.map((s) => s.group))];
  let bestLambda = lambdas[0];
  let bestErr = Infinity;
  for (const lambda of lambdas) {
    let total = 0;
    let n = 0;
    for (const g of groups) {
      const train = samples.filter((s) => s.group !== g);
      const test = samples.filter((s) => s.group === g);
      if (train.length === 0 || test.length === 0) continue;
      const m = fitRidge(
        train.map((s) => s.features),
        train.map((s) => s.x),
        train.map((s) => s.y),
        lambda,
      );
      for (const s of test) {
        const p = predict(m, s.features);
        total += Math.hypot(p.x - s.x, p.y - s.y);
        n++;
      }
    }
    const err = n ? total / n : Infinity;
    if (err < bestErr) {
      bestErr = err;
      bestLambda = lambda;
    }
  }
  const model = fitRidge(
    samples.map((s) => s.features),
    samples.map((s) => s.x),
    samples.map((s) => s.y),
    bestLambda,
  );
  return { model, cvErrorPx: bestErr };
}

/**
 * Indices of the head-only features in the feature vector (head angles,
 * head translation, nose tip, eye width as distance). Used for the head-pointer
 * model, which is far more stable on laptop webcams than iris position.
 */
export const HEAD_FEATURES = [9, 10, 11, 12, 13, 15, 16, 17];

export type GazeModelKind = 'eyes' | 'head' | 'blend';

/** Two fitted models and which one (or their average) is used. */
export interface GazeModel {
  kind: GazeModelKind;
  full: RidgeModel;
  head: RidgeModel;
}

export const headOnly = (f: number[]) => HEAD_FEATURES.map((i) => f[i]);

export function predictGaze(m: GazeModel, f: number[]): { x: number; y: number } {
  if (m.kind === 'eyes') return predict(m.full, f);
  const h = predict(m.head, headOnly(f));
  if (m.kind === 'head') return h;
  const e = predict(m.full, f);
  return { x: (e.x + h.x) / 2, y: (e.y + h.y) / 2 };
}

/**
 * Drop unreliable frames from one target's samples: the first part of the
 * window (the eyes may still be moving) and frames far from the median.
 */
export function cleanSamples(frames: number[][], skipFrac = 0.2, k = 3): number[][] {
  const kept = frames.slice(Math.floor(frames.length * skipFrac));
  if (kept.length < 6) return kept;
  const d = kept[0].length;
  const med: number[] = [], mad: number[] = [];
  for (let j = 0; j < d; j++) {
    const v = kept.map((f) => f[j]).sort((a, b) => a - b);
    const m = v[Math.floor(v.length / 2)];
    const a = v.map((x) => Math.abs(x - m)).sort((p, q) => p - q);
    med.push(m);
    mad.push(a[Math.floor(a.length / 2)] * 1.4826 + 1e-9);
  }
  const out = kept.filter((f) => [0, 1, 2, 3, 9, 10].every((j) => Math.abs(f[j] - med[j]) <= k * mad[j]));
  return out.length >= Math.max(4, kept.length * 0.5) ? out : kept;
}
