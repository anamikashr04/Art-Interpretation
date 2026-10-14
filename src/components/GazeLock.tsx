interface Props {
  locked: boolean;
  onToggle: () => void;
}

/**
 * Gaze Lock keeps the current detail open while reading or listening.
 * Manual selection still works while locked.
 */
export function GazeLock({ locked, onToggle }: Props) {
  return (
    <div className="panel-section">
      <div className="lock-row">
        <button className="btn btn-small" aria-pressed={locked} onClick={onToggle}>
          {locked ? 'Unlock' : 'Lock this detail'}
        </button>
        <span className="lock-hint" role="status" aria-live="polite">
          {locked ? 'Locked. Looking elsewhere will not change this detail.' : 'Keeps this detail open while you read or listen.'}
        </span>
      </div>
    </div>
  );
}
