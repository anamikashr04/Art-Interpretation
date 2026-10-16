import { useEffect, useRef } from 'react';
import { NEEDS_INPUT_MARKER } from '../data/regions';
import { panelBlocks } from '../services/panelContent';
import type { InteractionSource, ManualMethod, Region, SpeechState } from '../types';
import { AudioControls } from './AudioControls';
import { GazeLock } from './GazeLock';
import { Recommendation } from './Recommendation';

interface Props {
  gazeMode: boolean;
  regions: Region[];
  selected: Region | null;
  selectedSource: InteractionSource | null;
  explored: ReadonlySet<string>;
  suggestion: Region | null;
  locked: boolean;
  readAloud: boolean;
  onToggleReadAloud: () => void;
  speech: { state: SpeechState; error: string | null };
  onListen: () => void;
  onPause: () => void;
  onResume: () => void;
  onReplay: () => void;
  onStop: () => void;
  onToggleLock: () => void;
  onManualSelect: (id: string, method: ManualMethod) => void;
  onRecommendationSelect: (id: string) => void;
}

const OPENED_BY: Record<InteractionSource, string> = {
  gaze: 'Opened by your gaze',
  manual: 'Selected',
  recommendation: 'Opened from Explore next',
};

export function InterpretationPanel(p: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Move focus to the new heading only for explicit (non-gaze) selections,
  // so keyboard and screen reader users land on the new content.
  useEffect(() => {
    if (p.selected && p.selectedSource !== 'gaze') headingRef.current?.focus();
  }, [p.selected, p.selectedSource]);

  return (
    <aside className="panel" aria-label="Interpretation">
      <div className="panel-scroll">
        <div aria-live="polite" aria-atomic="true">
          {p.selected ? (
            <article>
              <p className="panel-kicker">Detail</p>
              {panelBlocks(p.selected).map((b, i) => {
                if (b.kind === 'title')
                  return (
                    <div key={i}>
                      <h2 ref={headingRef} tabIndex={-1}>
                        {b.text}
                      </h2>
                      {p.selectedSource && <p className="opened-by">{OPENED_BY[p.selectedSource]}</p>}
                    </div>
                  );
                if (b.kind === 'section')
                  return (
                    <h3 key={i} className="layer-label" data-layer={b.layer}>
                      {b.text}
                    </h3>
                  );
                if (b.kind === 'note')
                  return (
                    <p key={i} className={`layer-note${b.text.includes(NEEDS_INPUT_MARKER) ? ' empty-note' : ''}`}>
                      {b.text}
                    </p>
                  );
                if (b.kind === 'source')
                  return (
                    <p key={i} className={`layer-source${b.text.includes(NEEDS_INPUT_MARKER) ? ' placeholder' : ''}`}>
                      {b.text}
                    </p>
                  );
                return (
                  <p key={i} className={`body${b.text.includes(NEEDS_INPUT_MARKER) ? ' placeholder' : ''}`} data-layer={b.layer}>
                    {b.text}
                  </p>
                );
              })}
            </article>
          ) : (
            <div className="panel-intro">
              <h2>Take a moment with the painting.</h2>
              {p.gazeMode ? (
                <>
                  <p>Look at any part of the painting. When your gaze rests on a detail, information about it appears here and changes as you look around.</p>
                  <p>You can also select a detail by clicking it or choosing from the list below.</p>
                </>
              ) : (
                <p>Select any part of the painting, or choose a detail from the list below, to learn more about it.</p>
              )}
            </div>
          )}
        </div>

        {p.selected && (
          <AudioControls
            readAloud={p.readAloud}
            onToggleReadAloud={p.onToggleReadAloud}
            state={p.speech.state}
            error={p.speech.error}
            onListen={p.onListen}
            onPause={p.onPause}
            onResume={p.onResume}
            onReplay={p.onReplay}
            onStop={p.onStop}
          />
        )}

        {p.selected && p.gazeMode && <GazeLock locked={p.locked} onToggle={p.onToggleLock} />}

        <Recommendation suggestion={p.suggestion} hasExplored={p.explored.size > 0} onSelect={p.onRecommendationSelect} />

        <nav className="panel-section" aria-labelledby="all-details-label">
          <p className="section-label" id="all-details-label">
            All details
          </p>
          <ul className="region-list">
            {p.regions.map((r) => (
              <li key={r.id}>
                <button
                  aria-current={p.selected?.id === r.id ? 'true' : undefined}
                  onClick={(e) => p.onManualSelect(r.id, e.detail === 0 ? 'keyboard' : 'list')}
                >
                  <span>{r.title}</span>
                  {p.explored.has(r.id) && <span className="tag">Viewed</span>}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </aside>
  );
}
