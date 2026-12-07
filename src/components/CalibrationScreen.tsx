import { useEffect, useRef, useState } from 'react';
import { CalibrationError, type TargetInfo } from '../services/calibration';
import type { CalibrationResult } from '../types';

interface Props {
  calibrate: (onTarget: (t: TargetInfo) => void, signal: AbortSignal, pointing?: 'eyes' | 'head') => Promise<CalibrationResult>;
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
  const [pointing, setPointing] = useState<'eyes' | 'head'>(() => {
    try {
      return localStorage.getItem('artsee:pointing') === 'eyes' ? 'eyes' : 'head';
    } catch {
      return 'head';
    }
  });
  const choose = (v: 'eyes' | 'head') => {
    setPointing(v);
    try {
      localStorage.setItem('artsee:pointing', v);
    } catch {
      /* storage unavailable */
    }
  };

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
      const r = await calibrate(setTarget, ac.signal, pointing);
      setResult(r);
      setPhase('result');
      onLog('completed', {
        validationMeanErrorPx: r.meanErrorPx,
        method: r.method ?? 'eyes',
        pointing,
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
              ? `${pointing === 'head' ? 'Point your nose at the dot' : 'Look at the dot'}. Point ${target.index + 1} of ${target.total}${target.attempt > 0 ? ' (trying again)' : ''}.`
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
            <p className="lead">Dots will appear one at a time, mostly where the painting will be. You do not need to click.</p>
            <fieldset className="pointing">
              <legend>How will you point?</legend>
              <label>
                <input type="radio" name="pointing" checked={pointing === 'head'} onChange={() => choose('head')} /> <strong>With my head</strong> (recommended on a laptop): gently turn your head so your nose points at each dot, as if your face were a torch.
              </label>
              <label>
                <input type="radio" name="pointing" checked={pointing === 'eyes'} onChange={() => choose('eyes')} /> <strong>With my eyes</strong>: keep your head still and move only your eyes. Needs very good light.
              </label>
            </fieldset>
            <p>It takes about 40 seconds. Afterwards, point the same way you did here.</p>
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
              {result.method && ` Best result: ${result.method === 'head' ? 'head pointing' : result.method === 'blend' ? 'eyes and head together' : 'eye movement'}.`}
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
                ? pointing === 'eyes'
                  ? 'To improve it, calibrate again and choose "With my head": laptop webcams track head turns far more reliably than eye movements. Light in front of you and your face inside the oval also help.'
                  : 'To improve it: light in front of you, face inside the oval, and turn your head a little more so your nose clearly points at each dot. Then calibrate again, or continue and select details by hand.'
                : 'Webcam tracking is approximate. If a detail opens in the wrong place, click the right spot once: ArtSee learns from the click.'}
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
