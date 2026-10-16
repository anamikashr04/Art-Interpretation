import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { ARTWORK } from '../data/artwork';
import { hitTest, viewportToArtwork } from '../services/regionMapping';
import type { Region } from '../types';

export interface DebugInfo {
  showOutlines: boolean;
  candidateId: string | null;
  heldMs: number;
}

interface Props {
  regions: Region[];
  frameRef: RefObject<HTMLDivElement | null>;
  flash: { regionId: string; key: number } | null;
  onSelect: (regionId: string) => void;
  debug: DebugInfo | null;
  /** In gaze mode, label the painting as the eye-tracking area. */
  gazeMode?: boolean;
}

function polygonPoints(shape: Region['shapes'][number]) {
  return shape.map((p) => `${p.x},${p.y}`).join(' ');
}

function centroid(region: Region) {
  const pts = region.shapes[0];
  return { x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length };
}

/**
 * Shows the complete painting at its true proportions, as large as the
 * stage allows. The frame element is sized exactly to the painting, so its
 * bounding rectangle is the coordinate system for gaze and pointer mapping.
 * Region boundaries are invisible during normal use.
 */
export function ArtworkViewer({ regions, frameRef, flash, onSelect, debug, gazeMode = false }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [activeFlash, setActiveFlash] = useState<typeof flash>(null);
  const aspect = ARTWORK.naturalWidth / ARTWORK.naturalHeight;

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const fit = () => {
      const cs = getComputedStyle(stage);
      const availW = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const availH = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (availW <= 0 || availH <= 0) return;
      let w = availW;
      let h = w / aspect;
      if (h > availH) {
        h = availH;
        w = h * aspect;
      }
      setSize({ w: Math.floor(w), h: Math.floor(h) });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [aspect]);

  // Brief outline of the region that just opened, then remove it.
  useEffect(() => {
    if (!flash) return;
    setActiveFlash(flash);
    const id = window.setTimeout(() => setActiveFlash(null), 1600);
    return () => window.clearTimeout(id);
  }, [flash]);

  const pointToRegion = (clientX: number, clientY: number) => {
    const el = frameRef.current;
    if (!el) return null;
    const p = viewportToArtwork(clientX, clientY, el.getBoundingClientRect());
    return p ? hitTest(regions, p) : null;
  };

  const flashRegion = activeFlash ? regions.find((r) => r.id === activeFlash.regionId) : null;

  return (
    <section className="stage" ref={stageRef} aria-label="Painting" data-gaze-mode={gazeMode}>
      {gazeMode && (
        <p className="stage-hint">
          <strong>Eye tracking area</strong>
          Look anywhere on the painting. Hold your gaze on a detail until the ring fills.
        </p>
      )}
      {loadError ? (
        <div className="alert art-error" role="alert">
          The artwork image could not be loaded. Check that public{ARTWORK.imageSrc} exists.
        </div>
      ) : (
        size && (
          <div
            ref={frameRef}
            className="art-frame"
            data-hover={hovering}
            style={{ width: size.w, height: size.h }}
            onClick={(e) => {
              const r = pointToRegion(e.clientX, e.clientY);
              if (r) onSelect(r.id);
            }}
            onPointerMove={(e) => {
              if (e.pointerType !== 'mouse') return;
              const over = pointToRegion(e.clientX, e.clientY) !== null;
              if (over !== hovering) setHovering(over);
            }}
            onPointerLeave={() => setHovering(false)}
          >
            <img
              src={ARTWORK.imageSrc}
              alt={`${ARTWORK.title} by ${ARTWORK.artist}, ${ARTWORK.year}. ${ARTWORK.altText}`}
              draggable={false}
              onError={() => setLoadError(true)}
            />
            <svg className="art-overlay" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
              {flashRegion &&
                flashRegion.shapes.map((s, i) => <polygon key={`${activeFlash!.key}-${i}`} className="flash" points={polygonPoints(s)} />)}
              {debug?.showOutlines &&
                regions.map((r) =>
                  r.shapes.map((s, i) => (
                    <polygon key={`${r.id}-${i}`} className="debug-shape" data-candidate={debug.candidateId === r.id} points={polygonPoints(s)} />
                  )),
                )}
            </svg>
            {debug?.showOutlines &&
              regions.map((r) => {
                const c = centroid(r);
                return (
                  <span key={r.id} className="debug-label" style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%` }}>
                    {r.id}
                  </span>
                );
              })}
          </div>
        )
      )}
      {debug?.showOutlines && (
        <div className="debug-readout" aria-hidden="true">
          candidate: {debug.candidateId ?? '–'} · held {Math.round(debug.heldMs)} ms
        </div>
      )}
    </section>
  );
}
