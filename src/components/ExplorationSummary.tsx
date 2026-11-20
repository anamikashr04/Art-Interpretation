import { useState } from 'react';
import { ARTWORK } from '../data/artwork';
import { UI, localizeRegion } from '../i18n';
import { REGION_BY_ID } from '../data/regions';
import type { ExplorationEntry, Lang } from '../types';

interface Props {
  history: ExplorationEntry[];
  onFinish: (reflection: string) => void;
  lang?: Lang;
}

/**
 * Shows only the details the participant actually opened, in the order
 * they first opened them. No scores, rankings or profiles.
 */
export function ExplorationSummary({ history, onFinish, lang = 'en' }: Props) {
  const t = UI[lang];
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
    <main className="screen-center" lang={lang}>
      <div className="intro">
        <p className="eyebrow">{t.summaryEyebrow}</p>
        <h2 style={{ marginTop: 8 }}>{ARTWORK.title}</h2>
        {firstVisits.length > 0 ? (
          <>
            <p className="lead" style={{ marginTop: 12 }}>
              {t.summaryLead}
            </p>
            <ol className="journey">
              {firstVisits.map((h) => (
                <li key={h.regionId}>
                  <span>{REGION_BY_ID[h.regionId] ? localizeRegion(REGION_BY_ID[h.regionId], lang).title : h.regionId}</span>
                  <span className="how">{t.how[h.source]}</span>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className="lead" style={{ marginTop: 12 }}>
            {t.summaryNone}
          </p>
        )}

        <label className="field-label" htmlFor="reflection">
          {t.reflection}
        </label>
        <p className="field-hint" id="reflection-hint">
          {t.reflectionHint}
        </p>
        <textarea id="reflection" aria-describedby="reflection-hint" value={text} onChange={(e) => setText(e.target.value)} />

        <div className="actions">
          <button className="btn btn-primary" onClick={() => onFinish(text)}>
            {t.finish}
          </button>
        </div>
      </div>
    </main>
  );
}
