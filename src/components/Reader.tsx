import { useEffect, useRef } from 'react';
import { ARTWORK } from '../data/artwork';
import { LANGS, UI, localizeRegion } from '../i18n';
import type { NarrationSource } from '../hooks/useNarration';
import { NEEDS_INPUT_MARKER } from '../data/regions';
import { panelBlocks } from '../services/panelContent';
import type { InteractionSource, Lang, ManualMethod, Region, SpeechState } from '../types';

interface Props {
  gazeMode: boolean;
  status: { tone: 'on' | 'warn' | 'off'; text: string };
  notice: string | null;
  regions: Region[];
  selected: Region | null;
  selectedSource: InteractionSource | null;
  explored: ReadonlySet<string>;
  suggestion: Region | null;
  suggestionReason?: { reason: 'start' | 'related' | 'theme' | 'small' | 'order'; theme?: string } | null;
  readAloud: boolean;
  locked: boolean;
  speech: { state: SpeechState; error: string | null };
  onToggleReadAloud: () => void;
  onToggleLock: () => void;
  onPause: () => void;
  onResume: () => void;
  onReplay: () => void;
  onManualSelect: (id: string, method: ManualMethod) => void;
  onRecommendationSelect: (id: string) => void;
  onRecalibrate: () => void;
  /** Quick one-dot correction; only offered in gaze mode after calibration. */
  onRecentre?: () => void;
  onEnableTracking: () => void;
  onFinish: () => void;
  extraAction?: React.ReactNode;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  audioSource: NarrationSource | null;
}

function SpeakerIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    </svg>
  );
}

function LockIcon({ open }: { open: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d={open ? 'M8 11V8a4 4 0 0 1 7.5-2' : 'M8 11V8a4 4 0 0 1 8 0v3'} />
    </svg>
  );
}

/**
 * The single text column beside the painting: what the visitor is looking
 * at, and two controls (Read aloud, Lock gaze). Everything else is kept
 * small and quiet so the painting stays the focus.
 */
export function Reader(p: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const t = UI[p.lang];
  const title = (r: Region) => localizeRegion(r, p.lang).title;
  const OPENED_BY: Record<InteractionSource, string> = { gaze: t.openedGaze, manual: t.openedManual, recommendation: t.openedNext };
  const speaking = p.speech.state === 'speaking' || p.speech.state === 'starting';
  const paused = p.speech.state === 'paused';
  const unsupported = p.speech.state === 'unsupported';

  // Move focus to the new heading only for explicit (non-gaze) selections.
  useEffect(() => {
    if (p.selected && p.selectedSource !== 'gaze') headingRef.current?.focus();
  }, [p.selected, p.selectedSource]);

  return (
    <aside className="reader" aria-label="About this detail">
      <header className="reader-head">
        <div className="reader-top">
          <p className="reader-art">
            <span className="reader-art-title">{ARTWORK.title}</span>
            <span className="reader-art-meta">{p.lang === 'en' ? `${ARTWORK.artist}, ${ARTWORK.year}` : t.artist}</span>
          </p>
          <div className="lang-switch" role="group" aria-label="Language / भाषा">
            {LANGS.map((l) => (
              <button key={l.id} lang={l.id} aria-pressed={p.lang === l.id} onClick={() => p.onLangChange(l.id)}>
                {l.label}
              </button>
            ))}
          </div>
        </div>
        <p className="reader-status" data-tone={p.status.tone} role="status" aria-live="polite">
          <span className="dot" aria-hidden="true" />
          {p.status.text}
        </p>
        {p.notice && (
          <p className="reader-notice" role="status">
            {p.notice}{' '}
            {p.onRecentre && (
              <>
                <button className="text-btn" onClick={p.onRecentre}>
                  {t.recentre}
                </button>{' '}
                ·{' '}
              </>
            )}
            <button className="text-btn" onClick={p.onRecalibrate}>
              {t.recalibrate}
            </button>
          </p>
        )}
      </header>

      <div className="reader-body">
        <div aria-live="polite" aria-atomic="true" lang={p.lang}>
          {p.selected ? (
            <article className="detail">
              {panelBlocks(p.selected, p.lang).map((b, i) => {
                const empty = b.text.includes(NEEDS_INPUT_MARKER);
                switch (b.kind) {
                  case 'title':
                    return (
                      <div key={i} className="detail-head">
                        <h2 ref={headingRef} tabIndex={-1}>
                          {b.text}
                        </h2>
                        {p.selectedSource && <p className="detail-origin">{OPENED_BY[p.selectedSource]}</p>}
                      </div>
                    );
                  case 'section':
                    return (
                      <h3 key={i} className="detail-label">
                        {b.text}
                      </h3>
                    );
                  case 'note':
                    return (
                      <p key={i} className={empty ? 'detail-empty' : 'detail-note'}>
                        {b.text}
                      </p>
                    );
                  case 'source':
                    return (
                      <p key={i} className="detail-source">
                        {b.text}
                      </p>
                    );
                  default:
                    return (
                      <p key={i} className="detail-text" data-layer={b.layer}>
                        {b.text}
                      </p>
                    );
                }
              })}
            </article>
          ) : (
            <div className="detail intro-text">
              <h2>{t.introTitle}</h2>
              <p className="detail-text">{p.gazeMode ? t.introGaze : t.introManual}</p>
            </div>
          )}
        </div>

        {p.suggestion ? (
          <button className="next-link" onClick={() => p.onRecommendationSelect(p.suggestion!.id)}>
            <span className="next-label">
              {p.suggestionReason?.reason === 'theme' && p.suggestionReason.theme
                ? t.becauseTheme.replace('{x}', t.themes[p.suggestionReason.theme as keyof typeof t.themes] ?? p.suggestionReason.theme)
                : p.suggestionReason?.reason === 'small'
                  ? t.becauseSmall
                  : p.explored.size > 0 && p.selected && p.suggestionReason?.reason === 'related'
                    ? t.because.replace('{x}', title(p.selected))
                    : p.explored.size > 0
                      ? t.next
                      : t.startWith}
            </span>
            <span>{title(p.suggestion)}</span>
            <span aria-hidden="true">→</span>
          </button>
        ) : (
          <p className="detail-note next-done">{t.allSeen}</p>
        )}

        <details className="all-details">
          <summary>{t.allDetails}</summary>
          <ul>
            {p.regions.map((r) => (
              <li key={r.id}>
                <button
                  aria-current={p.selected?.id === r.id ? 'true' : undefined}
                  onClick={(e) => p.onManualSelect(r.id, e.detail === 0 ? 'keyboard' : 'list')}
                >
                  {title(r)}
                  {p.explored.has(r.id) && <span className="seen"> · {t.seen}</span>}
                </button>
              </li>
            ))}
          </ul>
        </details>
      </div>

      <footer className="reader-controls">
        <div className="toggles">
          <button className="toggle" aria-pressed={p.readAloud} onClick={p.onToggleReadAloud} disabled={unsupported} title="Shortcut: R">
            <SpeakerIcon />
            <span>{t.readAloud}</span>
            <span className="toggle-state">{p.readAloud ? t.on : t.off}</span>
          </button>
          {p.gazeMode && (
            <button className="toggle" aria-pressed={p.locked} onClick={p.onToggleLock} title="Shortcut: L">
              <LockIcon open={!p.locked} />
              <span>{t.lockGaze}</span>
              <span className="toggle-state">{p.locked ? t.on : t.off}</span>
            </button>
          )}
        </div>

        <p className="audio-line" role="status" aria-live="polite">
          {unsupported
            ? t.unsupported
            : p.speech.state === 'error'
              ? t.audioFailed
              : speaking
                ? p.audioSource === 'recording'
                  ? t.readingVoice
                  : t.reading
                : paused
                  ? t.paused
                  : p.locked
                    ? t.locked
                    : ''}
          {(speaking || paused) && (
            <>
              {' '}
              <button className="text-btn" onClick={paused ? p.onResume : p.onPause}>
                {paused ? t.resume : t.pause}
              </button>
            </>
          )}
          {p.selected && p.readAloud && !unsupported && (
            <>
              {' '}
              <button className="text-btn" onClick={p.onReplay}>
                {t.replay}
              </button>
            </>
          )}
        </p>

        <nav className="quiet-actions" aria-label="Session">
          {p.gazeMode ? (
            <>
              {p.onRecentre && (
                <button className="text-btn" onClick={p.onRecentre}>
                  {t.recentre}
                </button>
              )}
              <button className="text-btn" onClick={p.onRecalibrate}>
                {t.recalibrate}
              </button>
            </>
          ) : (
            <button className="text-btn" onClick={p.onEnableTracking}>
              {t.useTracking}
            </button>
          )}
          {p.extraAction}
          <button className="text-btn" onClick={p.onFinish}>
            {t.finish}
          </button>
        </nav>
      </footer>
    </aside>
  );
}
