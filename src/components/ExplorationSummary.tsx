import { useMemo, useState } from 'react';
import { ArchetypeCard } from './ArchetypeCard';
import { pickArchetype, visitStats } from '../services/archetype';
import { REGIONS } from '../data/regions';
import { ARTWORK } from '../data/artwork';
import { UI, localizeRegion } from '../i18n';
import { REGION_BY_ID } from '../data/regions';
import type { ExplorationEntry, Lang } from '../types';

interface Props {
  history: ExplorationEntry[];
  /** ms since session start when the summary opened. */
  endedAt: number;
  onFinish: (reflection: string) => void;
  lang?: Lang;
}

/**
 * Shows only the details the participant actually opened, in the order
 * they first opened them. No scores, rankings or profiles.
 */
export function ExplorationSummary({ history, endedAt, onFinish, lang = 'en' }: Props) {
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

  const stats = useMemo(() => visitStats(history, endedAt), [history, endedAt]);
  const archetype = useMemo(() => pickArchetype(stats, REGIONS.length), [stats]);
  const titles = useMemo(() => Object.fromEntries(REGIONS.map((r) => [r.id, localizeRegion(r, lang).title])), [lang]);
  const maxS = Math.max(1, ...stats.details.map((d) => d.seconds));
  const fmt = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} s`);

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
            <div className="stats-row" aria-label="Your visit in numbers">
              <div>
                <strong>
                  {stats.discovered}/{REGIONS.length}
                </strong>
                <span>details discovered</span>
              </div>
              <div>
                <strong>{fmt(stats.totalSeconds)}</strong>
                <span>with the painting</span>
              </div>
              <div>
                <strong>{stats.byGaze}</strong>
                <span>opened by your gaze</span>
              </div>
            </div>
            <p className="field-label">Where your attention went</p>
            <ul className="time-bars">
              {[...stats.details]
                .sort((a, b) => b.seconds - a.seconds)
                .map((d) => (
                  <li key={d.regionId}>
                    <span>{titles[d.regionId] ?? d.regionId}</span>
                    <span className="bar" aria-hidden="true">
                      <span style={{ width: `${(d.seconds / maxS) * 100}%` }} />
                    </span>
                    <span className="how">{fmt(d.seconds)}</span>
                  </li>
                ))}
            </ul>
            <ArchetypeCard archetype={archetype} stats={stats} titles={titles} />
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
