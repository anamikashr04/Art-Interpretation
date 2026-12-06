import { ARTWORK } from '../data/artwork';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Same breakpoint as the CSS: below it the reader panel moves under the painting. */
export const STACKED_BELOW = 900;

/** Width of the reader panel: CSS clamp(340px, 30vw, 440px). */
export function panelWidth(vw: number): number {
  return Math.min(440, Math.max(340, vw * 0.3));
}

/**
 * Where the painting will sit on screen on the painting page, in CSS px.
 * Mirrors the layout in ArtworkViewer (fit inside the stage, centred).
 * Returns null on narrow screens, where the layout stacks.
 */
export function paintingRect(vw: number, vh: number): Rect | null {
  if (vw <= STACKED_BELOW) return null;
  const stageW = vw - panelWidth(vw);
  const aspect = ARTWORK.naturalWidth / ARTWORK.naturalHeight;
  let h = vh;
  let w = h * aspect;
  if (w > stageW) {
    w = stageW;
    h = w / aspect;
  }
  w = Math.floor(w);
  h = Math.floor(h);
  return { x: (stageW - w) / 2, y: (vh - h) / 2, w, h };
}
