import { useEffect, useRef, useState } from 'react';
import { CalibrationError, type TargetInfo } from '../services/calibration';
import type { CalibrationResult } from '../types';

interface Props {
  calibrate: (onTarget: (t: TargetInfo) => void, signal: AbortSignal) => Promise<CalibrationResult>;
  facePresent: boolean;
  onLog: (status: string, data?: Record<string, string | number | boolean | null>) => void;
  onContinue: () => void;
  onManual: () => void;
}

type Phase = 'intro' | 'running' | 'result' | 'failed';

/**
 * Accuracy bands, as a share of the screen diagonal. They follow from the size of the
 * traced details on a laptop screen: the smallest (face, jewellery) are roughly 5% of the
 * diagonal across, the largest (sari, column, garden) roughly 10-15%. Working guidance only.
 */
const GOOD_PCT = 5;
const FAIR_PCT = 10;
const SUGGEST_RETRY_PCT = FAIR_PCT;

export function CalibrationScreen({ calibrate, facePresent, onLog, onContinue, onManual }: Props) {
  const [phase, setPhase] = useState<Phase>('intro');
  const [target, setTarget] = useState<TargetInfo | null>(null);
  const [result, setResult] = useState<CalibrationResult | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const start = async () => {
    // Calibrate in full screen so the window does not change size afterwards.
    if (document.fullscreenEnabled && !document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        /* the participant can still continue without full screen */
      }
    }
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setFailure(null);
    setResult(null);
    setPhase('running');
    onLog('started');
    try {
      const r = await calibrate(setTarget, ac.signal);
      setResult(r);
      setPhase('result');
      onLog('completed', {
        validationMeanErrorPx: r.meanErrorPx,
        validationMeanErrorPctOfDiagonal: r.meanErrorPct,
        faceFramePct: r.faceFramePct,
        calibrationPoints: r.pointsUsed,
        samples: r.samplesUsed,
        viewportWidth: r.viewport.width,
        viewportHeight: r.viewport.height,
      });
    } catch (e) {
      if (e instanceof CalibrationError && e.reason === 'aborted') {
        onLog('cancelled');
        setPhase('intro');
      } else {
        const msg = e instanceof Error ? e.message : 'Calibration did not finish.';
        setFailure(msg);
        setPhase('failed');
        onLog('failed', { reason: e instanceof CalibrationError ? e.reason : 'unknown' });
      }
    } finally {
      setTarget(null);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && abortRef.current) abortRef.current.abort();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      abortRef.current?.abort();
    };
  }, []);

  if (phase === 'running') {
    return (
      <div className="calib" role="dialog" aria-modal="true" aria-label="Calibration in progress">
        {target && (
          <div
            className="calib-dot"
            data-state={target.state}
            data-phase={target.phase}
            style={{ left: target.x, top: target.y }}
            aria-hidden="true"
          />
        )}
        <p className="calib-progress" role="status" aria-live="polite">
          {target
            ? target.phase === 'calibrate'
              ? `Look at the dot. Point ${target.index + 1} of ${target.total}${target.attempt > 0 ? ' (trying again)' : ''}.`
              : `Checking accuracy. Point ${target.index + 1} of ${target.total}.`
            : 'Preparing…'}
          {!facePresent && ' Your face is not visible right now.'} Press Esc to stop.
        </p>
      </div>
    );
  }

  return (
    <main className="screen-center">
      <div className="intro">
        {phase === 'intro' && (
          <>
            <h2>Calibrate eye tracking</h2>
            <p className="lead">Dots will appear one at a time, mostly where the painting will be, and a few on the right where the text appears. Look at the centre of each dot until it moves. You do not need to click.</p>
            <p>It takes about 40 seconds. Keep your head as still as you comfortably can, and stay in this position afterwards: move your eyes, not your head, when you look at the text on the right.</p>
            <div className="actions">
              <button className="btn btn-primary" onClick={start} autoFocus>
                Start
              </button>
              <button className="btn" onClick={onManual}>
                Use manual selection instead
              </button>
            </div>
            <p className="note">The painting opens in full screen. Press Esc at any time to leave full screen.</p>
          </>
        )}

        {phase === 'result' && result && (
          <>
            <h2>Calibration finished</h2>
            <p className="lead">
              In the accuracy check{result.targetLayout === 'painting' ? ' on the painting' : ''}, the estimate was on average about {result.meanErrorPx} px from each
              dot ({result.meanErrorPct}% of the screen diagonal).
            </p>
            <p className={`quality quality-${result.meanErrorPct <= GOOD_PCT ? 'good' : result.meanErrorPct <= FAIR_PCT ? 'fair' : 'poor'}`}>
              {result.meanErrorPct <= GOOD_PCT
                ? 'Good: small details such as the face and jewellery should respond to your gaze.'
                : result.meanErrorPct <= FAIR_PCT
                  ? 'Fair: larger details such as the sari, column and garden should respond; small details may need a click.'
                  : 'Too far for reliable gaze selection. Aim for under 10% (under 5% for small details).'}
            </p>
            <p>
              {result.faceFramePct < 60 && `Your face was only detected in ${result.faceFramePct}% of camera frames. Better light on your face usually helps. `}
              {result.meanErrorPct > SUGGEST_RETRY_PCT
                ? 'To improve it: sit facing the screen with light in front of you, keep your face inside the oval, follow each dot with your eyes, and keep your head still. Then calibrate again, or continue and select details by hand.'
                : 'Webcam eye tracking is approximate. You can always select details by hand as well.'}
            </p>
            <div className="actions">
              <button className="btn btn-primary" onClick={onContinue} autoFocus>
                Continue to the painting
              </button>
              <button className="btn" onClick={start}>
                Calibrate again
              </button>
              <button className="btn" onClick={onManual}>
                Use manual selection
              </button>
            </div>
          </>
        )}

        {phase === 'failed' && (
          <>
            <h2>Calibration did not finish</h2>
            <div className="alert" role="alert">
              {failure} Check that your face is well lit and visible to the camera.
            </div>
            <div className="actions">
              <button className="btn btn-primary" onClick={start} autoFocus>
                Try again
              </button>
              <button className="btn" onClick={onManual}>
                Continue with manual selection
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
