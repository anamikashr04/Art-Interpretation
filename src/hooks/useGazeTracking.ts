import { useCallback, useEffect, useRef, useState } from 'react';
import { GAZE } from '../config';
import { runCalibration, type TargetInfo } from '../services/calibration';
import { EngineError, GazeEngine } from '../services/gazeEngine';
import { predict, type RidgeModel } from '../services/regression';
import { PointFilter } from '../services/smoothing';
import type { CalibrationResult, FaceFrame, GazeEstimate } from '../types';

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
  const modelRef = useRef<RidgeModel | null>(null);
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
      const p = predict(model, frame.features);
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

  const calibrate = useCallback(async (onTarget: (t: TargetInfo) => void, signal: AbortSignal) => {
    const engine = engineRef.current;
    if (!engine) throw new Error('Engine not ready');
    modelRef.current = null;
    setCalibration(null);
    const out = await runCalibration(engine, { width: window.innerWidth, height: window.innerHeight }, onTarget, signal);
    modelRef.current = out.model;
    filterRef.current.reset();
    setCalibration(out.result);
    return out.result;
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
