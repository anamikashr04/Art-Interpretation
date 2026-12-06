import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import type { FaceFrame } from '../types';
import { extractFeatures, facePosition } from './gazeFeatures';
import { assetUrl } from '../assetUrl';

/**
 * Wrapper around MediaPipe Face Landmarker (Tasks Vision, Apache 2.0).
 *
 * What it returns: per video frame, 478 normalised face landmarks (with iris
 * centres), 52 blendshape scores and a facial transformation matrix.
 * What it does NOT return: where the person is looking on the screen.
 * This class only converts each frame into a feature vector. Screen-space
 * gaze comes from the calibration model (see calibration.ts).
 *
 * All processing runs locally in the browser. The WASM runtime and the model
 * file are served from this app's own origin (public/mediapipe), prepared by
 * scripts/setup-assets.mjs.
 */

export const WASM_BASE = assetUrl('mediapipe/wasm');
export const MODEL_PATH = assetUrl('mediapipe/face_landmarker.task');

export type EngineErrorKind = 'model-missing' | 'load-failed' | 'runtime';

export class EngineError extends Error {
  kind: EngineErrorKind;
  constructor(kind: EngineErrorKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

type Listener = (frame: FaceFrame) => void;

async function assertAsset(url: string, label: string) {
  let res: Response;
  try {
    res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
  } catch {
    throw new EngineError('model-missing', `${label} could not be reached.`);
  }
  // Dev servers often answer missing files with index.html, so check the type too.
  const type = res.headers.get('content-type') ?? '';
  if (!res.ok || type.includes('text/html')) {
    throw new EngineError('model-missing', `${label} is missing. Run "npm run setup-assets".`);
  }
}

export class GazeEngine {
  private landmarker: FaceLandmarker | null = null;
  private video: HTMLVideoElement | null = null;
  private rafId = 0;
  private vfcId = 0;
  private running = false;
  private lastVideoTime = -1;
  private lastTs = 0;
  private listeners = new Set<Listener>();
  delegate: 'GPU' | 'CPU' | null = null;

  async init(): Promise<void> {
    if (this.landmarker) return;
    await assertAsset(MODEL_PATH, 'The face landmarker model');
    await assertAsset(`${WASM_BASE}/vision_wasm_internal.js`, 'The MediaPipe WASM runtime');

    let fileset;
    try {
      fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
    } catch (e) {
      throw new EngineError('load-failed', `Could not load the MediaPipe runtime. ${(e as Error).message ?? ''}`);
    }

    const options = (delegate: 'GPU' | 'CPU') => ({
      baseOptions: { modelAssetPath: MODEL_PATH, delegate },
      runningMode: 'VIDEO' as const,
      numFaces: 1,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    });

    try {
      this.landmarker = await FaceLandmarker.createFromOptions(fileset, options('GPU'));
      this.delegate = 'GPU';
    } catch {
      try {
        this.landmarker = await FaceLandmarker.createFromOptions(fileset, options('CPU'));
        this.delegate = 'CPU';
      } catch (e) {
        throw new EngineError('load-failed', `Could not start the face landmarker. ${(e as Error).message ?? ''}`);
      }
    }
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  start(video: HTMLVideoElement) {
    if (!this.landmarker) throw new EngineError('runtime', 'Engine not initialised');
    this.cancelLoop();
    this.video = video;
    this.lastVideoTime = -1;
    this.running = true;
    // Prefer requestVideoFrameCallback: it fires once per new camera frame,
    // even when the page is busy. Fall back to requestAnimationFrame.
    const v = video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
    };
    if (typeof v.requestVideoFrameCallback === 'function') {
      const onFrame = () => {
        if (!this.running || this.video !== video) return;
        this.processFrame();
        this.vfcId = v.requestVideoFrameCallback!(onFrame);
      };
      this.vfcId = v.requestVideoFrameCallback(onFrame);
    } else {
      const loop = () => {
        if (!this.running) return;
        this.rafId = requestAnimationFrame(loop);
        this.processFrame();
      };
      this.rafId = requestAnimationFrame(loop);
    }
  }

  private cancelLoop() {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    const v = this.video as (HTMLVideoElement & { cancelVideoFrameCallback?: (id: number) => void }) | null;
    if (v && this.vfcId && typeof v.cancelVideoFrameCallback === 'function') v.cancelVideoFrameCallback(this.vfcId);
    this.vfcId = 0;
  }

  private processFrame() {
    const video = this.video;
    const lm = this.landmarker;
    if (!video || !lm || video.readyState < 2 || video.videoWidth === 0) return;
    if (video.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = video.currentTime;
    // MediaPipe requires strictly increasing timestamps.
    const ts = Math.max(performance.now(), this.lastTs + 1);
    this.lastTs = ts;
    let features: number[] | null = null;
    let position: FaceFrame['position'] = null;
    try {
      const res = lm.detectForVideo(video, ts);
      position = facePosition(res.faceLandmarks?.[0], res.facialTransformationMatrixes?.[0]?.data);
      features = extractFeatures({
        landmarks: res.faceLandmarks?.[0],
        blendshapes: res.faceBlendshapes?.[0]?.categories,
        matrix: res.facialTransformationMatrixes?.[0]?.data,
        aspect: video.videoWidth / video.videoHeight,
      });
    } catch {
      features = null;
    }
    const frame: FaceFrame = { t: ts, features, position };
    this.listeners.forEach((l) => l(frame));
  }

  stop() {
    this.cancelLoop();
    this.video = null;
  }

  dispose() {
    this.stop();
    this.listeners.clear();
    try {
      this.landmarker?.close();
    } catch {
      /* already closed */
    }
    this.landmarker = null;
    this.delegate = null;
  }
}
