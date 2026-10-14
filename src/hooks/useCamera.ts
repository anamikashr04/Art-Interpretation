import { useCallback, useEffect, useRef, useState } from 'react';
import type { CameraStatus } from '../types';

/**
 * Camera lifecycle. Access is requested only when `start()` is called
 * (i.e. after the participant chooses "Enable camera").
 * Video stays on this device. Nothing is recorded or uploaded.
 */
export function useCamera() {
  const [status, setStatus] = useState<CameraStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
    setStatus((s) => (s === 'ready' || s === 'pending' ? 'stopped' : s));
  }, []);

  const start = useCallback(async (): Promise<{ stream: MediaStream | null; status: CameraStatus }> => {
    setError(null);
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setStatus('error');
      setError('This browser cannot use the camera here. Use a recent Chrome or Edge over https or localhost.');
      return { stream: null, status: 'error' };
    }
    setStatus('pending');
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
        audio: false,
      });
      streamRef.current = s;
      setStream(s);
      setStatus('ready');
      // If the camera is unplugged or taken by another app, report it.
      s.getVideoTracks()[0]?.addEventListener('ended', () => {
        setStatus('error');
        setError('The camera stopped sending video.');
      });
      return { stream: s, status: 'ready' };
    } catch (e) {
      const name = (e as DOMException)?.name ?? '';
      let next: CameraStatus = 'error';
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        next = 'denied';
        setError('Camera access was not allowed. You can continue with manual selection, or allow the camera in your browser settings and try again.');
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        next = 'not-found';
        setError('No camera was found on this device.');
      } else if (name === 'NotSupportedError' || name === 'TypeError') {
        setError('This browser cannot provide camera video here. Try a recent Chrome or Edge.');
      } else if (name === 'NotReadableError' || name === 'AbortError') {
        setError('The camera is in use by another application, or could not be started.');
      } else {
        setError('The camera could not be started.');
      }
      setStatus(next);
      return { stream: null, status: next };
    }
  }, []);

  // Release the camera when the component using this hook unmounts.
  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  return { status, error, stream, start, stop };
}
