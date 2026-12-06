import { useEffect, useRef, useState, type RefObject } from 'react';
import type { FacePosition } from '../types';

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  getPosition: () => FacePosition | null | undefined;
  onReadyChange?: (ready: boolean) => void;
  /** Camera under the screen (e.g. many gaming laptops): the face is seen from below, so more head pitch is normal. */
  cameraBelow?: boolean;
}

interface Check {
  id: string;
  ok: boolean;
  label: string;
  hint: string;
}

/**
 * Live positioning guide shown before calibration. It checks, from the face
 * landmarks and a tiny downsampled copy of the camera image, that the face is
 * centred in the frame, at a suitable distance, facing the screen, evenly lit
 * and steady. Thresholds are practical starting points, not validated values.
 */
export const POSITION = {
  centreTol: 0.12, // max offset of the face centre from the image centre (fraction of image)
  minSize: 0.2, // face width as a fraction of image width: smaller = too far
  maxSize: 0.45, // larger = too close
  maxYaw: 12, // degrees
  maxPitch: 15,
  maxPitchCameraBelow: 30, // seen from below, a level head reads as tilted
  maxRoll: 8,
  minLuma: 60, // mean face brightness, 0–255
  maxLuma: 215,
  backlight: 1.35, // background brighter than face by this factor = light behind
  steadyTol: 0.02, // max movement of the face centre over the last second
};

export function PositionGuide({ videoRef, getPosition, onReadyChange, cameraBelow = false }: Props) {
  const [checks, setChecks] = useState<Check[] | null>(null);
  const history = useRef<{ t: number; x: number; y: number }[]>([]);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const lastReady = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      const p = getPosition();
      const video = videoRef.current;
      if (!p) {
        setChecks(null);
        if (lastReady.current) onReadyChange?.((lastReady.current = false));
        return;
      }
      const now = performance.now();
      history.current = [...history.current.filter((h) => now - h.t < 1000), { t: now, x: p.cx, y: p.cy }];
      const xs = history.current.map((h) => h.x), ys = history.current.map((h) => h.y);
      const moved = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));

      // lighting from a 64 x 48 copy of the frame
      let faceLuma = -1, bgLuma = -1;
      if (video && video.videoWidth) {
        const c = (canvas.current ??= document.createElement('canvas'));
        c.width = 64;
        c.height = 48;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, 64, 48);
          const d = ctx.getImageData(0, 0, 64, 48).data;
          const x0 = Math.floor((p.cx - p.size / 2) * 64), x1 = Math.ceil((p.cx + p.size / 2) * 64);
          const hh = p.size * 1.3 * (video.videoWidth / video.videoHeight);
          const y0 = Math.floor((p.cy - hh / 2) * 48), y1 = Math.ceil((p.cy + hh / 2) * 48);
          let fs = 0, fn = 0, bs = 0, bn = 0;
          for (let y = 0; y < 48; y++)
            for (let x = 0; x < 64; x++) {
              const i = (y * 64 + x) * 4;
              const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
              if (x >= x0 && x <= x1 && y >= y0 && y <= y1) (fs += l), fn++;
              else (bs += l), bn++;
            }
          if (fn) faceLuma = fs / fn;
          if (bn) bgLuma = bs / bn;
        }
      }

      // The preview is mirrored, so "left" and "right" are given as the visitor sees them.
      const shownX = 1 - p.cx;
      const offX = shownX - 0.5, offY = p.cy - 0.5;
      const centred = Math.abs(offX) <= POSITION.centreTol && Math.abs(offY) <= POSITION.centreTol;
      const centreHint = Math.abs(offX) > Math.abs(offY) ? (offX > 0 ? 'Move a little to your left.' : 'Move a little to your right.') : offY > 0 ? 'Move your head a little higher in the frame.' : 'Move your head a little lower in the frame.';
      const distOk = p.size >= POSITION.minSize && p.size <= POSITION.maxSize;
      const facing = Math.abs(p.yaw) <= POSITION.maxYaw && Math.abs(p.pitch) <= (cameraBelow ? POSITION.maxPitchCameraBelow : POSITION.maxPitch);
      const upright = Math.abs(p.roll) <= POSITION.maxRoll;
      const lightKnown = faceLuma >= 0;
      const tooDark = lightKnown && faceLuma < POSITION.minLuma;
      const tooBright = lightKnown && faceLuma > POSITION.maxLuma;
      const backlit = lightKnown && bgLuma > faceLuma * POSITION.backlight;
      const lightOk = !lightKnown || (!tooDark && !tooBright && !backlit);
      const steady = moved <= POSITION.steadyTol;

      const list: Check[] = [
        { id: 'centre', ok: centred, label: 'Face inside the frame', hint: centreHint },
        { id: 'distance', ok: distOk, label: "About an arm's length away", hint: p.size < POSITION.minSize ? 'Move a little closer to the screen.' : 'Move back a little from the screen.' },
        { id: 'facing', ok: facing, label: 'Facing the screen', hint: cameraBelow ? 'Face the middle of the screen, not the camera.' : 'Turn your head to face the screen directly.' },
        { id: 'upright', ok: upright, label: 'Head upright', hint: 'Straighten your head; try not to tilt it to one side.' },
        { id: 'light', ok: lightOk, label: 'Lighting on your face', hint: tooDark ? 'Your face is too dark. Add light in front of you.' : tooBright ? 'Your face is too bright. Reduce the light shining on it.' : 'There is bright light behind you. Turn away from windows or lamps.' },
        { id: 'steady', ok: steady, label: 'Holding still', hint: 'Hold your head still for a moment.' },
      ];
      setChecks(list);
      const ready = list.every((c) => c.ok);
      if (ready !== lastReady.current) {
        lastReady.current = ready;
        onReadyChange?.(ready);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [videoRef, getPosition, onReadyChange, cameraBelow]);

  const allOk = !!checks && checks.every((c) => c.ok);
  const firstIssue = checks?.find((c) => !c.ok);
  return (
    <div className="position-guide">
      <div className={`guide-status${allOk ? ' ok' : ''}`} role="status" aria-live="polite">
        {!checks ? 'Looking for your face. Sit in front of the camera.' : allOk ? 'Good position. Keep it during calibration.' : firstIssue!.hint}
      </div>
      <ul className="guide-checks">
        {(checks ?? []).map((c) => (
          <li key={c.id} className={c.ok ? 'ok' : 'todo'}>
            <span aria-hidden="true">{c.ok ? '✓' : '•'}</span> {c.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
