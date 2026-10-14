/**
 * TEST-ONLY synthetic face generator.
 *
 * Produces MediaPipe-shaped landmark data whose iris position depends on a
 * hidden "true" gaze point, plus noise. It exists to test the calibration,
 * regression, mapping and dwell code paths without a camera. It says nothing
 * about real webcam accuracy and is never part of the production app.
 */

export interface SimFace {
  landmarks: { x: number; y: number; z: number }[];
  blendshapes: { categoryName: string; score: number }[];
  matrix: number[];
}

let seed = 12345;
function rand() {
  // Deterministic LCG so tests are repeatable.
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}
export function resetSeed(s = 12345) {
  seed = s;
}
function gauss() {
  const u = Math.max(rand(), 1e-9);
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * @param gx gaze x as a fraction of screen width (0..1)
 * @param gy gaze y as a fraction of screen height (0..1)
 * @param noise iris jitter as a fraction of eye width
 */
export function simulateFace(gx: number, gy: number, noise = 0.01, blink = false): SimFace {
  const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  const set = (i: number, x: number, y: number) => (lm[i] = { x, y, z: 0 });
  // Video is 4:3 in this simulation; coordinates are normalised.
  const eyeW = 0.06;
  const eyes = [
    { outer: 33, inner: 133, upper: 159, lower: 145, iris: 468, cx: 0.42 },
    { outer: 263, inner: 362, upper: 386, lower: 374, iris: 473, cx: 0.58 },
  ];
  const cy = 0.45;
  const offX = (gx - 0.5) * 0.35 * eyeW;
  const offY = (gy - 0.5) * 0.22 * eyeW;
  for (const e of eyes) {
    const dir = e.cx < 0.5 ? -1 : 1;
    set(e.outer, e.cx + (dir * eyeW) / 2, cy);
    set(e.inner, e.cx - (dir * eyeW) / 2, cy);
    const open = blink ? 0.002 : 0.022 + (0.5 - gy) * 0.006;
    set(e.upper, e.cx, cy - open / 2);
    set(e.lower, e.cx, cy + open / 2);
    set(e.iris, e.cx + offX + gauss() * noise * eyeW, cy + offY + gauss() * noise * eyeW);
  }
  set(1, 0.5, 0.55);
  const h = gx - 0.5;
  const v = gy - 0.5;
  const blendshapes = [
    { categoryName: 'eyeBlinkLeft', score: blink ? 0.9 : 0.05 },
    { categoryName: 'eyeBlinkRight', score: blink ? 0.9 : 0.05 },
    { categoryName: 'eyeLookDownLeft', score: Math.max(0, v) },
    { categoryName: 'eyeLookDownRight', score: Math.max(0, v) },
    { categoryName: 'eyeLookUpLeft', score: Math.max(0, -v) },
    { categoryName: 'eyeLookUpRight', score: Math.max(0, -v) },
    { categoryName: 'eyeLookInLeft', score: Math.max(0, -h) },
    { categoryName: 'eyeLookOutRight', score: Math.max(0, -h) },
    { categoryName: 'eyeLookOutLeft', score: Math.max(0, h) },
    { categoryName: 'eyeLookInRight', score: Math.max(0, h) },
  ].map((b) => ({ ...b, score: Math.min(1, Math.max(0, b.score + gauss() * 0.02)) }));
  const matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0.1 * gauss(), 0.1 * gauss(), -50 + gauss() * 0.2, 1];
  return { landmarks: lm, blendshapes, matrix };
}
