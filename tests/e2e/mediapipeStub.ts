/**
 * E2E TEST STUB for '@mediapipe/tasks-vision'. Used ONLY by the local
 * headless-browser test build (see tests/e2e/README.md), never by `vite build`.
 *
 * It replaces the face landmarker with the synthetic face generator. The
 * simulated participant looks at the calibration dot when one is shown,
 * otherwise at window.__SIM__.target (viewport px). This lets the test exercise
 * calibration -> regression -> smoothing -> region mapping -> dwell -> panel.
 * It does not test MediaPipe or real webcam accuracy.
 */
import { simulateFace } from '../simulatedFace';

declare global {
  interface Window {
    __SIM__?: { target?: { x: number; y: number }; facePresent?: boolean; noise?: number };
  }
}

export class FilesetResolver {
  static async forVisionTasks(basePath?: string) {
    return { wasmLoaderPath: `${basePath}/vision_wasm_internal.js`, wasmBinaryPath: `${basePath}/vision_wasm_internal.wasm` };
  }
}

export class FaceLandmarker {
  static async createFromOptions() {
    return new FaceLandmarker();
  }
  detectForVideo() {
    const sim = window.__SIM__ ?? {};
    if (sim.facePresent === false) return { faceLandmarks: [], faceBlendshapes: [], facialTransformationMatrixes: [] };
    let target = sim.target ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const dot = document.querySelector('.calib-dot');
    if (dot) {
      const r = dot.getBoundingClientRect();
      target = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    const f = simulateFace(target.x / window.innerWidth, target.y / window.innerHeight, sim.noise ?? 0.015);
    return {
      faceLandmarks: [f.landmarks],
      faceBlendshapes: [{ categories: f.blendshapes, headIndex: 0, headName: '' }],
      facialTransformationMatrixes: [{ rows: 4, columns: 4, data: f.matrix }],
    };
  }
  close() {}
}
