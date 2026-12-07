import { useCallback, useEffect, useRef, useState } from 'react';
import { GAZE, HEAD_DRIFT, RECENTRE } from '../config';
import { paintingRect } from '../services/layout';
import { runCalibration, type TargetInfo } from '../services/calibration';
import { EngineError, GazeEngine } from '../services/gazeEngine';
import { predictGaze, type GazeModel } from '../services/regression';
import { PointFilter } from '../services/smoothing';
import type { CalibrationResult, FaceFrame, GazeEstimate, HeadBaseline, HeadDrift } from '../types';

export type EngineStatus = 'idle' | 'loading' | 'ready' | 'error';

type GazeListener = (estimate: GazeEstimate | null, t: number) => void;

/**
 * Connects camera -> MediaPipe engine -> calibration model -> smoothing.
 * Emits smoothed screen-space gaze estimates (viewport CSS px) to subscribers,
 * or null for frames without a usable estimate. Never fabricates estimates.
 */
export function useGazeTracking() {
  const engineRef = useRef<GazeEngine | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const modelRef = useRef<GazeModel | null>(null);
  const pointingRef = useRef<'eyes' | 'head'>('eyes');
  /** Recent raw estimates, for click-to-correct. */
  const rawHist = useRef<{ t: number; x: number; y: number }[]>([]);
  const filterRef = useRef(new PointFilter(GAZE.smoothing.minCutoff, GAZE.smoothing.beta, GAZE.smoothing.dCutoff));
  const gazeListeners = useRef(new Set<GazeListener>());
  const lastFaceAt = useRef(0);
  const faceCount = useRef(0);
  const unsubRef = useRef<(() => void) | null>(null);

  const [engineStatus, setEngineStatus] = useState<EngineStatus>('idle');
  const [engineError, setEngineError] = useState<string | null>(null);
  const [faceReady, setFaceReady] = useState(false);
  const [facePresent, setFacePresent] = useState(false);
  const [lost, setLost] = useState(false);
  const [calibration, setCalibration] = useState<CalibrationResult | null>(null);
  const [delegate, setDelegate] = useState<'GPU' | 'CPU' | null>(null);
  const facePresentRef = useRef(false);
  const positionRef = useRef<FaceFrame['position']>(null);
  /** Latest face position, read by the positioning guide. */
  const getPosition = useCallback(() => positionRef.current, []);
  const stats = useRef({ frames: 0, face: 0, valid: 0, since: performance.now() });
  /** Head position at calibration, and a constant offset from the last re-centre. */
  const baselineRef = useRef<HeadBaseline | null>(null);
  const biasRef = useRef({ x: 0, y: 0 });
  const driftSince = useRef<number | null>(null);
  const driftKind = useRef<HeadDrift>(null);
  const [drift, setDrift] = useState<HeadDrift>(null);
  /** Raw (unsmoothed, uncorrected) predictions are collected here during a re-centre. */
  const rawSink = useRef<((p: { x: number; y: number }) => void) | null>(null);

  /** Live tracking diagnostics since the last call (for researcher mode). */
  const takeStats = useCallback(() => {
    const s = stats.current;
    const secs = Math.max((performance.now() - s.since) / 1000, 0.001);
    const out = {
      fps: Math.round(s.frames / secs),
      facePct: s.frames ? Math.round((s.face / s.frames) * 100) : 0,
      onScreenPct: s.face ? Math.round((s.valid / s.face) * 100) : 0,
    };
    stats.current = { frames: 0, face: 0, valid: 0, since: performance.now() };
    return out;
  }, []);

  const onFrame = useCallback((frame: FaceFrame) => {
    const has = frame.features !== null;
    positionRef.current = frame.position ?? null;
    // Compare the head with where it was during calibration.
    const b = baselineRef.current, q = frame.position;
    if (b && q) {
      const ratio = q.size / b.size;
      const kind: HeadDrift =
        ratio > 1 + HEAD_DRIFT.sizeRatio ? 'closer'
        : ratio < 1 - HEAD_DRIFT.sizeRatio ? 'further'
        : pointingRef.current === 'head' ? null // turning the head is how the visitor points
        : Math.abs(q.yaw - b.yaw) > HEAD_DRIFT.angle || Math.abs(q.pitch - b.pitch) > HEAD_DRIFT.angle ? 'turned'
        : Math.hypot(q.cx - b.cx, q.cy - b.cy) > HEAD_DRIFT.shift ? 'moved'
        : null;
      if (kind) {
        if (driftSince.current === null) driftSince.current = frame.t;
        driftKind.current = frame.t - driftSince.current >= HEAD_DRIFT.holdMs ? kind : driftKind.current;
      } else {
        driftSince.current = null;
        driftKind.current = null;
      }
    }
    stats.current.frames++;
    if (has) stats.current.face++;
    if (has) {
      lastFaceAt.current = frame.t;
      if (faceCount.current < GAZE.faceFramesRequired) {
        faceCount.current++;
        if (faceCount.current >= GAZE.faceFramesRequired) setFaceReady(true);
      }
    }
    if (has !== facePresentRef.current) {
      facePresentRef.current = has;
      setFacePresent(has);
    }

    const model = modelRef.current;
    if (!model || gazeListeners.current.size === 0) return;
    let estimate: GazeEstimate | null = null;
    if (frame.features) {
      const raw = predictGaze(model, frame.features);
      rawHist.current.push({ t: frame.t, x: raw.x, y: raw.y });
      while (rawHist.current.length && frame.t - rawHist.current[0].t > 1000) rawHist.current.shift();
      rawSink.current?.(raw);
      const p = { x: raw.x - biasRef.current.x, y: raw.y - biasRef.current.y };
      const w = window.innerWidth, h = window.innerHeight, tol = GAZE.offscreenTolerance;
      const valid = Number.isFinite(p.x) && Number.isFinite(p.y) && p.x > -w * tol && p.x < w * (1 + tol) && p.y > -h * tol && p.y < h * (1 + tol);
      if (valid) {
        stats.current.valid++;
        const s = filterRef.current.filter(p.x, p.y, frame.t);
        estimate = { t: frame.t, x: s.x, y: s.y };
      }
    }
    gazeListeners.current.forEach((l) => l(estimate, frame.t));
  }, []);

  const init = useCallback(
    async (stream: MediaStream): Promise<boolean> => {
      setEngineError(null);
      setEngineStatus('loading');
      faceCount.current = 0;
      setFaceReady(false);
      try {
        // Hidden video element used only as input to the landmarker.
        let video = videoRef.current;
        if (!video) {
          video = document.createElement('video');
          video.muted = true;
          video.playsInline = true;
          video.setAttribute('aria-hidden', 'true');
          // Kept at a normal size and fully opaque, but painted behind the app
          // (#root has its own background and stacking context). Browsers may
          // stop updating videos that are tiny or transparent.
          Object.assign(video.style, {
            position: 'fixed',
            width: '160px',
            height: '120px',
            left: '0',
            bottom: '0',
            zIndex: '-1',
            pointerEvents: 'none',
          });
          document.body.appendChild(video);
          videoRef.current = video;
        }
        video.srcObject = stream;
        await video.play();

        if (!engineRef.current) engineRef.current = new GazeEngine();
        await engineRef.current.init();
        setDelegate(engineRef.current.delegate);
        unsubRef.current?.();
        unsubRef.current = engineRef.current.subscribe(onFrame);
        engineRef.current.start(video);
        setEngineStatus('ready');
        return true;
      } catch (e) {
        setEngineStatus('error');
        setEngineError(e instanceof EngineError ? e.message : `Eye tracking could not start. ${(e as Error)?.message ?? ''}`);
        return false;
      }
    },
    [onFrame],
  );

  const calibrate = useCallback(async (onTarget: (t: TargetInfo) => void, signal: AbortSignal, pointing: 'eyes' | 'head' = 'eyes') => {
    pointingRef.current = pointing;
    const engine = engineRef.current;
    if (!engine) throw new Error('Engine not ready');
    modelRef.current = null;
    setCalibration(null);
    const vw = window.innerWidth, vh = window.innerHeight;
    const out = await runCalibration(engine, { width: vw, height: vh }, onTarget, signal, {}, paintingRect(vw, vh), pointing);
    modelRef.current = out.model;
    baselineRef.current = out.baseline;
    biasRef.current = { x: 0, y: 0 };
    driftSince.current = null;
    driftKind.current = null;
    setDrift(null);
    filterRef.current.reset();
    setCalibration(out.result);
    return out.result;
  }, []);

  /**
   * One-dot re-centre: the visitor looks at a dot in the middle of the painting.
   * The average offset between the model's estimate and the dot is removed
   * from later estimates, and the current head position becomes the new
   * reference. Fixes a constant shift (e.g. after leaning) without recalibrating.
   * Returns the offset removed, in px, or null if too few frames were seen.
   */
  const recentre = useCallback(async (target: { x: number; y: number }, signal: AbortSignal): Promise<number | null> => {
    if (!modelRef.current) return null;
    const wait = (ms: number) =>
      new Promise<void>((res, rej) => {
        const id = window.setTimeout(res, ms);
        signal.addEventListener('abort', () => (window.clearTimeout(id), rej(new Error('aborted'))), { once: true });
      });
    await wait(RECENTRE.settleMs);
    const got: { x: number; y: number }[] = [];
    const poses: HeadBaseline[] = [];
    rawSink.current = (p) => {
      got.push(p);
      const q = positionRef.current;
      if (q) poses.push({ cx: q.cx, cy: q.cy, size: q.size, yaw: q.yaw, pitch: q.pitch });
    };
    try {
      await wait(RECENTRE.sampleMs);
    } finally {
      rawSink.current = null;
    }
    if (got.length < RECENTRE.minSamples) return null;
    const mx = got.reduce((s, p) => s + p.x, 0) / got.length;
    const my = got.reduce((s, p) => s + p.y, 0) / got.length;
    biasRef.current = { x: mx - target.x, y: my - target.y };
    if (poses.length) {
      const n = poses.length;
      baselineRef.current = (['cx', 'cy', 'size', 'yaw', 'pitch'] as const).reduce((b, k) => ({ ...b, [k]: poses.reduce((s, q) => s + q[k], 0) / n }), {} as HeadBaseline);
    }
    driftSince.current = null;
    driftKind.current = null;
    setDrift(null);
    filterRef.current.reset();
    return Math.round(Math.hypot(biasRef.current.x, biasRef.current.y));
  }, []);

  /**
   * Click-to-correct: when the visitor clicks a point while gaze is on, they
   * are almost certainly looking at it. Half of the gap between the recent
   * estimate and the click is added to the offset correction.
   */
  const nudge = useCallback((cx: number, cy: number) => {
    const h = rawHist.current.filter((r) => rawHist.current.length && rawHist.current[rawHist.current.length - 1].t - r.t <= 500);
    if (!modelRef.current || h.length < 3) return;
    const mx = h.reduce((s, r) => s + r.x, 0) / h.length;
    const my = h.reduce((s, r) => s + r.y, 0) / h.length;
    const b = biasRef.current;
    biasRef.current = { x: b.x * 0.5 + (mx - cx) * 0.5, y: b.y * 0.5 + (my - cy) * 0.5 };
  }, []);

  const subscribeGaze = useCallback((l: GazeListener) => {
    gazeListeners.current.add(l);
    return () => {
      gazeListeners.current.delete(l);
    };
  }, []);

  /** Pause frame processing (e.g. while on another screen) without unloading. */
  const pause = useCallback(() => engineRef.current?.stop(), []);
  const resume = useCallback(() => {
    if (engineRef.current && videoRef.current && engineStatus === 'ready') engineRef.current.start(videoRef.current);
  }, [engineStatus]);

  /** Release everything: frame loop, landmarker, hidden video element. */
  const shutdown = useCallback(() => {
    unsubRef.current?.();
    unsubRef.current = null;
    engineRef.current?.dispose();
    engineRef.current = null;
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
      videoRef.current.remove();
      videoRef.current = null;
    }
    modelRef.current = null;
    baselineRef.current = null;
    biasRef.current = { x: 0, y: 0 };
    setDrift(null);
    gazeListeners.current.clear();
    faceCount.current = 0;
    setFaceReady(false);
    setFacePresent(false);
    facePresentRef.current = false;
    setLost(false);
    setCalibration(null);
    setEngineStatus('idle');
    setDelegate(null);
  }, []);

  // Detect loss of tracking (no usable face for a while).
  useEffect(() => {
    if (engineStatus !== 'ready') return;
    const id = window.setInterval(() => {
      const isLost = performance.now() - lastFaceAt.current > GAZE.lostAfterMs;
      setLost((prev) => (prev === isLost ? prev : isLost));
      const d = isLost ? null : driftKind.current;
      setDrift((prev) => (prev === d ? prev : d));
    }, 200);
    return () => window.clearInterval(id);
  }, [engineStatus]);

  useEffect(() => shutdown, [shutdown]);

  return {
    engineStatus,
    engineError,
    faceReady,
    facePresent,
    lost,
    calibration,
    drift,
    recentre,
    nudge,
    hasModel: calibration !== null,
    delegate,
    init,
    calibrate,
    subscribeGaze,
    takeStats,
    getPosition,
    pause,
    resume,
    shutdown,
  };
}

export type GazeTracking = ReturnType<typeof useGazeTracking>;
