import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { ARTWORK } from '../data/artwork';
import { hitTest, viewportToArtwork } from '../services/regionMapping';
import type { Region } from '../types';

export interface DebugInfo {
  showOutlines: boolean;
  candidateId: string | null;
  heldMs: number;
}

/** Imperative handle so the gaze loop can update the highlight every frame without re-rendering. */
export interface HighlightHandle {
  /** Highlight one region (0 = off, 1 = full) and dim the rest of the painting slightly. */
  set: (regionId: string | null, strength: number) => void;
}

interface Props {
  regions: Region[];
  frameRef: RefObject<HTMLDivElement | null>;
  highlightRef: RefObject<HighlightHandle | null>;
  selectedId: string | null;
  flash: { regionId: string; key: number } | null;
  onSelect: (regionId: string) => void;
  /** Screen point of a click on the painting (used to correct gaze). */
  onPoint?: (x: number, y: number) => void;
  debug: DebugInfo | null;
}

function polygonPoints(shape: Region['shapes'][number]) {
  return shape.map((p) => `${p.x},${p.y}`).join(' ');
}

/** SVG path covering the whole painting with holes cut out for the region (even-odd fill). */
function dimPath(region: Region) {
  const holes = region.shapes.map((s) => `M${s.map((p) => `${p.x} ${p.y}`).join(' L')} Z`).join(' ');
  return `M0 0 H1 V1 H0 Z ${holes}`;
}

function centroid(region: Region) {
  const pts = region.shapes[0];
  return { x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length };
}

/**
 * Shows the complete painting at its true proportions, as large as the
 * available height allows. The frame element is sized exactly to the
 * painting, so its bounding rectangle is the coordinate system for gaze and
 * pointer mapping. Region boundaries are invisible until a region is being
 * looked at (or hovered), when it is outlined and the rest is dimmed slightly.
 */
export function ArtworkViewer({ regions, frameRef, highlightRef, selectedId, flash, onSelect, onPoint, debug }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const groupRefs = useRef(new Map<string, SVGGElement>());
  const current = useRef<{ id: string | null; s: number }>({ id: null, s: 0 });
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [activeFlash, setActiveFlash] = useState<typeof flash>(null);
  const aspect = ARTWORK.naturalWidth / ARTWORK.naturalHeight;

  useImperativeHandle(
    highlightRef,
    () => ({
      set(regionId, strength) {
        const s = regionId ? Math.max(0, Math.min(1, strength)) : 0;
        const prev = current.current;
        if (prev.id === regionId && Math.abs(prev.s - s) < 0.02) return;
        if (prev.id && prev.id !== regionId) groupRefs.current.get(prev.id)?.style.setProperty('--h', '0');
        if (regionId) groupRefs.current.get(regionId)?.style.setProperty('--h', s.toFixed(3));
        current.current = { id: regionId, s };
      },
    }),
    [],
  );

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const fit = () => {
      const cs = getComputedStyle(stage);
      const availW = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const availH = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (availW <= 0 || availH <= 0) return;
      let h = availH;
      let w = h * aspect;
      if (w > availW) {
        w = availW;
        h = w / aspect;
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
    const id = window.setTimeout(() => setActiveFlash(null), 1400);
    return () => window.clearTimeout(id);
  }, [flash]);

  const pointToRegion = (clientX: number, clientY: number) => {
    const el = frameRef.current;
    if (!el) return null;
    const p = viewportToArtwork(clientX, clientY, el.getBoundingClientRect());
    return p ? hitTest(regions, p) : null;
  };

  const flashRegion = activeFlash ? regions.find((r) => r.id === activeFlash.regionId) : null;
  const selectedRegion = selectedId ? regions.find((r) => r.id === selectedId) : null;

  return (
    <section className="stage" ref={stageRef} aria-label="Painting">
      {loadError ? (
        <div className="alert art-error" role="alert">
          The artwork image could not be loaded. Check that public/images/hamse-damayanti.png exists.
        </div>
      ) : (
        size && (
          <div
            ref={frameRef}
            className="art-frame"
            data-hover={hovering}
            style={{ width: size.w, height: size.h }}
            onClick={(e) => {
              onPoint?.(e.clientX, e.clientY);
              const r = pointToRegion(e.clientX, e.clientY);
              if (r) onSelect(r.id);
            }}
            onPointerMove={(e) => {
              if (e.pointerType !== 'mouse') return;
              const r = pointToRegion(e.clientX, e.clientY);
              if ((r !== null) !== hovering) setHovering(r !== null);
              highlightRef.current?.set(r?.id ?? null, r ? 0.6 : 0);
            }}
            onPointerLeave={() => {
              setHovering(false);
              highlightRef.current?.set(null, 0);
            }}
          >
            <img
              src={ARTWORK.imageSrc}
              alt={`${ARTWORK.title} by ${ARTWORK.artist}, ${ARTWORK.year}. ${ARTWORK.altText}`}
              draggable={false}
              onError={() => setLoadError(true)}
            />
            <svg className="art-overlay" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
              {regions.map((r) => (
                <g
                  key={r.id}
                  className="hl"
                  data-region={r.id}
                  ref={(el) => {
                    if (el) groupRefs.current.set(r.id, el);
                    else groupRefs.current.delete(r.id);
                  }}
                >
                  <path className="hl-dim" d={dimPath(r)} fillRule="evenodd" />
                  {r.shapes.map((s, i) => (
                    <polygon key={i} className="hl-line" points={polygonPoints(s)} />
                  ))}
                </g>
              ))}
              {selectedRegion &&
                selectedRegion.shapes.map((s, i) => <polygon key={`sel-${i}`} className="selected-line" points={polygonPoints(s)} />)}
              {flashRegion &&
                flashRegion.shapes.map((s, i) => <polygon key={`${activeFlash!.key}-${i}`} className="flash" points={polygonPoints(s)} />)}
              {debug?.showOutlines &&
                regions.map((r) =>
                  r.shapes.map((s, i) => (
                    <polygon key={`${r.id}-d${i}`} className="debug-shape" data-candidate={debug.candidateId === r.id} points={polygonPoints(s)} />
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
