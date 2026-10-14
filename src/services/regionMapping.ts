import type { ArtPoint, Polygon, Region } from '../types';

/** Displayed artwork rectangle in viewport CSS pixels. */
export interface ArtRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Convert a viewport point (CSS px) to artwork-relative coordinates.
 * The image element is sized to the painting's aspect ratio (no letterboxing
 * or cropping inside the element), so its bounding rectangle is the painting.
 * Returns null if the rectangle is empty.
 */
export function viewportToArtwork(x: number, y: number, rect: ArtRect): ArtPoint | null {
  if (rect.width <= 0 || rect.height <= 0) return null;
  return { x: (x - rect.left) / rect.width, y: (y - rect.top) / rect.height };
}

export function isInsideArtwork(p: ArtPoint): boolean {
  return p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;
}

/** Ray-casting point-in-polygon test. */
export function pointInPolygon(p: ArtPoint, poly: Polygon): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    const intersects = a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x;
    if (intersects) inside = !inside;
  }
  return inside;
}

function distToSegment(p: ArtPoint, a: ArtPoint, b: ArtPoint, aspect: number): number {
  // Work in a space where one unit is the artwork width on both axes.
  const ax = a.x, ay = a.y * aspect, bx = b.x, by = b.y * aspect, px = p.x, py = p.y * aspect;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  const cx = ax + t * dx, cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

/**
 * Distance from a point to a polygon, in units of artwork width.
 * Returns 0 if the point is inside. `aspect` is height / width.
 */
export function distanceToPolygon(p: ArtPoint, poly: Polygon, aspect: number): number {
  if (pointInPolygon(p, poly)) return 0;
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    best = Math.min(best, distToSegment(p, poly[j], poly[i], aspect));
  }
  return best;
}

export function regionContains(region: Region, p: ArtPoint): boolean {
  return region.shapes.some((s) => pointInPolygon(p, s));
}

export function distanceToRegion(region: Region, p: ArtPoint, aspect: number): number {
  return Math.min(...region.shapes.map((s) => distanceToPolygon(p, s, aspect)));
}

/** Highest-priority region containing the point, or null. */
export function hitTest(regions: Region[], p: ArtPoint): Region | null {
  let best: Region | null = null;
  for (const r of regions) {
    if (regionContains(r, p) && (!best || r.priority > best.priority)) best = r;
  }
  return best;
}

/**
 * Region candidate with hysteresis. If the point is still within `margin`
 * (fraction of artwork width) of the sticky region, the sticky region is
 * kept. This reduces flicker between neighbouring regions.
 */
export function findCandidate(
  regions: Region[],
  p: ArtPoint,
  stickyId: string | null,
  margin: number,
  aspect: number,
): Region | null {
  if (!isInsideArtwork(p)) {
    // Allow a small overshoot beyond the frame when sticky.
    if (!stickyId) return null;
  }
  if (stickyId) {
    const sticky = regions.find((r) => r.id === stickyId);
    if (sticky) {
      const hit = isInsideArtwork(p) ? hitTest(regions, p) : null;
      // A strictly higher-priority region that contains the point wins immediately.
      if (hit && hit.id !== sticky.id && hit.priority > sticky.priority) return hit;
      if (distanceToRegion(sticky, p, aspect) <= margin) return sticky;
    }
  }
  return isInsideArtwork(p) ? hitTest(regions, p) : null;
}
