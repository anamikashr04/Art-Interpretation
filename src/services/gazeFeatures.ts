/**
 * Turns one MediaPipe Face Landmarker result into a numeric feature vector
 * for gaze regression. Pure function, no MediaPipe import, so it can be tested.
 *
 * Face Landmarker gives 478 normalised landmarks (including iris centres),
 * 52 blendshape scores and a 4x4 facial transformation matrix. None of
 * these is a screen coordinate. The calibration step learns the mapping.
 */

export interface LandmarkLike {
  x: number;
  y: number;
  z?: number;
}

export interface BlendshapeLike {
  categoryName: string;
  score: number;
}

// Landmark indices (MediaPipe face mesh with iris refinement).
const R_OUTER = 33, R_INNER = 133, R_UPPER = 159, R_LOWER = 145, R_IRIS = 468;
const L_OUTER = 263, L_INNER = 362, L_UPPER = 386, L_LOWER = 374, L_IRIS = 473;
const NOSE_TIP = 1;

const EYE_LOOK = [
  'eyeLookDownLeft',
  'eyeLookDownRight',
  'eyeLookInLeft',
  'eyeLookInRight',
  'eyeLookOutLeft',
  'eyeLookOutRight',
  'eyeLookUpLeft',
  'eyeLookUpRight',
];

export const BLINK_THRESHOLD = 0.75;
export const FEATURE_COUNT = 26;

interface Eye {
  hx: number;
  hy: number;
  open: number;
  width: number;
}

function eye(lm: LandmarkLike[], outer: number, inner: number, upper: number, lower: number, iris: number, aspect: number): Eye {
  // Scale x by the video aspect ratio so distances are isotropic.
  const ox = lm[outer].x * aspect, oy = lm[outer].y;
  const ix = lm[inner].x * aspect, iy = lm[inner].y;
  const cx = (ox + ix) / 2, cy = (oy + iy) / 2;
  const width = Math.hypot(ix - ox, iy - oy) || 1e-6;
  const px = lm[iris].x * aspect, py = lm[iris].y;
  const open = Math.hypot((lm[upper].x - lm[lower].x) * aspect, lm[upper].y - lm[lower].y) / width;
  return { hx: (px - cx) / width, hy: (py - cy) / width, open, width };
}

/** Euler-style angles and translation from a column-major 4x4 matrix. */
export function headPose(m: ArrayLike<number> | null): [number, number, number, number, number, number] {
  if (!m || m.length < 16) return [0, 0, 0, 0, 0, 0];
  const r00 = m[0], r10 = m[1], r20 = m[2], r21 = m[6], r22 = m[10];
  const yaw = Math.atan2(-r20, Math.hypot(r21, r22));
  const pitch = Math.atan2(r21, r22);
  const roll = Math.atan2(r10, r00);
  return [yaw, pitch, roll, m[12], m[13], m[14]];
}

export interface FeatureInput {
  landmarks: LandmarkLike[] | undefined;
  blendshapes: BlendshapeLike[] | undefined;
  matrix: ArrayLike<number> | null | undefined;
  /** video width / height */
  aspect: number;
}

/**
 * Returns the feature vector, or null if the frame is unusable
 * (no face, no iris landmarks, eyes closed, or non-finite values).
 */
export function extractFeatures(input: FeatureInput): number[] | null {
  const lm = input.landmarks;
  if (!lm || lm.length < 478) return null;

  const scores: Record<string, number> = {};
  for (const b of input.blendshapes ?? []) scores[b.categoryName] = b.score;
  if ((scores.eyeBlinkLeft ?? 0) > BLINK_THRESHOLD && (scores.eyeBlinkRight ?? 0) > BLINK_THRESHOLD) return null;

  const r = eye(lm, R_OUTER, R_INNER, R_UPPER, R_LOWER, R_IRIS, input.aspect);
  const l = eye(lm, L_OUTER, L_INNER, L_UPPER, L_LOWER, L_IRIS, input.aspect);
  const mx = (r.hx + l.hx) / 2;
  const my = (r.hy + l.hy) / 2;
  const pose = headPose(input.matrix ?? null);
  const nose = lm[NOSE_TIP];
  const scale = (r.width + l.width) / 2;

  const f = [
    r.hx, r.hy, l.hx, l.hy,
    mx * mx, my * my, mx * my,
    r.open, l.open,
    ...pose,
    nose.x, nose.y, scale,
    ...EYE_LOOK.map((k) => scores[k] ?? 0),
  ];
  if (f.length !== FEATURE_COUNT || f.some((v) => !Number.isFinite(v))) return null;
  return f;
}

/** Face box and head angles for the positioning guide. */
export function facePosition(landmarks: LandmarkLike[] | undefined, matrix: ArrayLike<number> | null | undefined) {
  if (!landmarks || landmarks.length < 10) return null;
  let minX = 1, maxX = 0, minY = 1, maxY = 0;
  for (const p of landmarks) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const [yaw, pitch, roll] = headPose(matrix ?? null);
  const deg = (r: number) => (r * 180) / Math.PI;
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, size: maxX - minX, yaw: deg(yaw), pitch: deg(pitch), roll: deg(roll) };
}
