import { useEffect, useRef, useState } from 'react';
import { PositionGuide } from './PositionGuide';
import type { FacePosition } from '../types';
import type { CameraStatus } from '../types';
import type { EngineStatus } from '../hooks/useGazeTracking';

interface Props {
  cameraStatus: CameraStatus;
  cameraError: string | null;
  engineStatus: EngineStatus;
  engineError: string | null;
  stream: MediaStream | null;
  faceReady: boolean;
  facePresent: boolean;
  onEnable: () => void;
  onContinueWithout: () => void;
  onStartCalibration: () => void;
  getPosition: () => FacePosition | null | undefined;
}

/**
 * Explains the camera before asking for it, then shows camera and
 * tracking status separately: a working camera does not mean the gaze
 * engine is producing usable estimates.
 */
const CAMERA_BELOW_KEY = 'artsee:camera-below';
function readCameraBelow(): boolean {
  try {
    return localStorage.getItem(CAMERA_BELOW_KEY) === '1';
  } catch {
    return false;
  }
}

export function CameraPermission(p: Props) {
  const [cameraBelow, setCameraBelow] = useState(readCameraBelow);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [positioned, setPositioned] = useState(false);

  useEffect(() => {
    const v = videoRef.current;
    if (v && p.stream && v.srcObject !== p.stream) {
      v.srcObject = p.stream;
      v.play().catch(() => undefined);
    }
  }, [p.stream, p.engineStatus]);

  const cameraFailed = p.cameraStatus === 'denied' || p.cameraStatus === 'not-found' || p.cameraStatus === 'error';
  const engineFailed = p.engineStatus === 'error';
  const showIntro = p.cameraStatus === 'idle' || p.cameraStatus === 'stopped';

  return (
    <main className="screen-center">
      <div className="intro">
        <h2>Let your eyes guide the experience.</h2>
        <p className="lead">
          This prototype uses your webcam to estimate where you are looking at the artwork. Camera access is optional. You can continue using
          manual selection if you prefer.
        </p>
        <p className="note" style={{ marginTop: 12 }}>
          Video is processed in this browser and is not recorded or uploaded.
        </p>

        {showIntro && (
          <div className="actions">
            <button className="btn btn-primary" onClick={p.onEnable} autoFocus>
              Enable camera
            </button>
            <button className="btn" onClick={p.onContinueWithout}>
              Continue without camera
            </button>
          </div>
        )}

        {p.cameraStatus === 'pending' && (
          <p className="status-line" role="status">
            <span className="spinner" aria-hidden="true" /> Waiting for camera permission. Check the prompt from your browser.
          </p>
        )}

        {cameraFailed && (
          <>
            <div className="alert" role="alert">
              {p.cameraError}
            </div>
            <div className="actions">
              <button className="btn btn-primary" onClick={p.onContinueWithout} autoFocus>
                Continue with manual selection
              </button>
              <button className="btn" onClick={p.onEnable}>
                Try again
              </button>
            </div>
          </>
        )}

        {p.cameraStatus === 'ready' && (
          <>
            <p className="status-line" role="status">
              {p.engineStatus === 'loading' && (
                <>
                  <span className="spinner" aria-hidden="true" /> Camera on. Preparing eye tracking…
                </>
              )}
              {p.engineStatus === 'ready' && !p.faceReady && (
                <>
                  <span className="spinner" aria-hidden="true" /> Camera on. Looking for your face…
                </>
              )}
              {p.engineStatus === 'ready' && p.faceReady && <>Camera on. Your face is visible. Eye tracking is ready to calibrate.</>}
            </p>

            {engineFailed && (
              <>
                <div className="alert" role="alert">
                  The camera works, but eye tracking could not start. {p.engineError}
                </div>
                <div className="actions">
                  <button className="btn btn-primary" onClick={p.onContinueWithout} autoFocus>
                    Continue with manual selection
                  </button>
                </div>
              </>
            )}

            {p.engineStatus === 'ready' && (
              <div className="preview">
                <div className={`preview-frame${positioned ? ' ok' : ''}`}>
                  <video ref={videoRef} muted playsInline aria-label="Camera preview for positioning" />
                  <svg className="face-oval" viewBox="0 0 400 300" aria-hidden="true">
                    <ellipse cx="200" cy="150" rx="68" ry="92" />
                  </svg>
                </div>
                <div>
                  <p className="guide-intro">Place your face inside the oval. The guide checks your position before calibration, which makes eye tracking more accurate.</p>
                  <label className="camera-below">
                    <input
                      type="checkbox"
                      checked={cameraBelow}
                      onChange={(e) => {
                        setCameraBelow(e.target.checked);
                        try {
                          localStorage.setItem(CAMERA_BELOW_KEY, e.target.checked ? '1' : '0');
                        } catch {
                          /* storage unavailable */
                        }
                      }}
                    />{' '}
                    My camera is below the screen (for example, some gaming laptops such as the Lenovo Legion)
                  </label>
                  <PositionGuide videoRef={videoRef} getPosition={p.getPosition} onReadyChange={setPositioned} cameraBelow={cameraBelow} />
                </div>
              </div>
            )}

            {p.engineStatus === 'ready' && (
              <div className="actions">
                <button className={positioned ? 'btn btn-primary' : 'btn'} onClick={p.onStartCalibration} disabled={!p.faceReady}>
                  Start calibration
                </button>
                <button className="btn" onClick={p.onContinueWithout}>
                  Continue without camera
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
