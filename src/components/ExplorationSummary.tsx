import { useState } from 'react';
import { ARTWORK, REFLECTION_QUESTION } from '../data/artwork';
import { REGION_BY_ID } from '../data/regions';
import type { ExplorationEntry, InteractionSource } from '../types';

interface Props {
  history: ExplorationEntry[];
  onFinish: (reflection: string) => void;
}

const HOW: Record<InteractionSource, string> = {
  gaze: 'by looking',
  manual: 'selected',
  recommendation: 'from Explore next',
};

/**
 * Shows only the details the participant actually opened, in the order
 * they first opened them. No scores, rankings or profiles.
 */
export function ExplorationSummary({ history, onFinish }: Props) {
  const [text, setText] = useState('');
  const firstVisits: ExplorationEntry[] = [];
  const seen = new Set<string>();
  for (const h of history) {
    if (!seen.has(h.regionId)) {
      seen.add(h.regionId);
      firstVisits.push(h);
    }
  }

  return (
    <main className="screen-center">
      <div className="intro">
        <p className="eyebrow">Your exploration</p>
        <h2 style={{ marginTop: 8 }}>{ARTWORK.title}</h2>
        {firstVisits.length > 0 ? (
          <>
            <p className="lead" style={{ marginTop: 12 }}>
              The details you opened, in the order you first opened them.
            </p>
            <ol className="journey">
              {firstVisits.map((h) => (
                <li key={h.regionId}>
                  <span>{REGION_BY_ID[h.regionId]?.title ?? h.regionId}</span>
                  <span className="how">{HOW[h.source]}</span>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className="lead" style={{ marginTop: 12 }}>
            You did not open any details this time.
          </p>
        )}

        <label className="field-label" htmlFor="reflection">
          {REFLECTION_QUESTION}
        </label>
        <p className="field-hint" id="reflection-hint">
          Optional. Stays on this device as part of the research notes.
        </p>
        <textarea id="reflection" aria-describedby="reflection-hint" value={text} onChange={(e) => setText(e.target.value)} />

        <div className="actions">
          <button className="btn btn-primary" onClick={() => onFinish(text)}>
            Finish
          </button>
        </div>
      </div>
    </main>
  );
}
