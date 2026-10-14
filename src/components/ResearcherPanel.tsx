import { useEffect, useRef, useState } from 'react';
import { REGIONS, isPlaceholder } from '../data/regions';
import { download, exportFilename, toCSV, toJSON } from '../services/exportSession';
import { sessionLogger } from '../services/sessionLogger';
import type { AppSettings, CalibrationResult, SessionRecord, TrackingState } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSettings: (s: AppSettings) => void;
  trackingState: TrackingState;
  calibration: CalibrationResult | null;
  delegate: string | null;
}

/**
 * Researcher-only controls. Available only when the page is opened with
 * ?researcher in the URL. Kept separate from the visitor interface.
 */
export function ResearcherPanel({ open, onClose, settings, onSettings, trackingState, calibration, delegate }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setSessions(sessionLogger.all());
      d.showModal();
    } else if (!open && d.open) d.close();
  }, [open]);

  const current = sessionLogger.current;
  const placeholders = REGIONS.filter(isPlaceholder).length;

  const exportSet = (set: SessionRecord[], fmt: 'json' | 'csv') => {
    if (set.length === 0) return;
    if (fmt === 'json') download(exportFilename(set, 'json'), toJSON(set), 'application/json');
    else download(exportFilename(set, 'csv'), toCSV(set), 'text/csv');
  };

  const clearAll = () => {
    if (window.confirm('Delete all stored sessions from this browser? This cannot be undone.')) {
      sessionLogger.clearAll();
      setSessions([]);
    }
  };

  return (
    <dialog ref={ref} className="research" onClose={onClose} aria-labelledby="research-title">
      <div className="research-inner">
        <h2 id="research-title">Researcher mode</h2>

        <h3>Status</h3>
        <dl>
          <dt>Session</dt>
          <dd>{current?.sessionId ?? '–'}</dd>
          <dt>Mode</dt>
          <dd>{current?.mode ?? '–'}</dd>
          <dt>Events this session</dt>
          <dd>{current?.events.length ?? 0}</dd>
          <dt>Tracking state</dt>
          <dd>{trackingState}</dd>
          <dt>Landmarker delegate</dt>
          <dd>{delegate ?? '–'}</dd>
          <dt>Calibration check</dt>
          <dd>{calibration ? `${calibration.meanErrorPx} px mean error (${calibration.meanErrorPct}% of diagonal), ${calibration.samplesUsed} samples` : 'not calibrated'}</dd>
          <dt>Local storage</dt>
          <dd>{sessionLogger.storageAvailable ? 'available' : 'NOT available: events kept in memory for this page only'}</dd>
          <dt>Content</dt>
          <dd className={placeholders ? 'warn-text' : undefined}>
            {placeholders ? `${placeholders} of ${REGIONS.length} regions still show [NEEDS INPUT] text` : 'All regions have content'}
          </dd>
        </dl>

        <h3>Interaction parameters</h3>
        <div className="row">
          <label htmlFor="dwell">Dwell threshold: {settings.dwellMs} ms</label>
          <input
            id="dwell"
            type="range"
            min={800}
            max={3000}
            step={100}
            value={settings.dwellMs}
            onChange={(e) => onSettings({ ...settings, dwellMs: Number(e.target.value) })}
          />
        </div>
        <div className="row">
          <label htmlFor="hold">Reading hold: {settings.readingHoldMs} ms</label>
          <input
            id="hold"
            type="range"
            min={0}
            max={10000}
            step={500}
            value={settings.readingHoldMs}
            onChange={(e) => onSettings({ ...settings, readingHoldMs: Number(e.target.value) })}
          />
        </div>
        <div className="row">
          <label htmlFor="cool">Cooldown: {settings.cooldownMs} ms</label>
          <input
            id="cool"
            type="range"
            min={0}
            max={5000}
            step={250}
            value={settings.cooldownMs}
            onChange={(e) => onSettings({ ...settings, cooldownMs: Number(e.target.value) })}
          />
        </div>

        <h3>Debug (turn off before participant testing)</h3>
        <div className="row">
          <label>
            <input type="checkbox" checked={settings.showRegionOutlines} onChange={(e) => onSettings({ ...settings, showRegionOutlines: e.target.checked })} />{' '}
            Show region outlines and dwell candidate
          </label>
        </div>
        <div className="row">
          <label>
            <input type="checkbox" checked={settings.showGazePoint} onChange={(e) => onSettings({ ...settings, showGazePoint: e.target.checked })} /> Show
            estimated gaze point
          </label>
        </div>

        <h3>Export (files are saved to this device only)</h3>
        <div className="row">
          <button className="btn btn-small" disabled={!current} onClick={() => current && exportSet([current], 'json')}>
            This session · JSON
          </button>
          <button className="btn btn-small" disabled={!current} onClick={() => current && exportSet([current], 'csv')}>
            This session · CSV
          </button>
        </div>
        <div className="row">
          <button className="btn btn-small" disabled={sessions.length === 0} onClick={() => exportSet(sessionLogger.all(), 'json')}>
            All sessions ({sessions.length}) · JSON
          </button>
          <button className="btn btn-small" disabled={sessions.length === 0} onClick={() => exportSet(sessionLogger.all(), 'csv')}>
            All sessions ({sessions.length}) · CSV
          </button>
          <button className="btn btn-small" onClick={clearAll}>
            Delete stored sessions
          </button>
        </div>

        <div className="actions" style={{ marginTop: 24 }}>
          <button className="btn btn-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}
