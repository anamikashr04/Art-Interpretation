import type { SpeechState } from '../types';

interface Props {
  readAloud: boolean;
  onToggleReadAloud: () => void;
  state: SpeechState;
  error: string | null;
  onListen: () => void;
  onPause: () => void;
  onResume: () => void;
  onReplay: () => void;
  onStop: () => void;
}

const STATUS: Record<SpeechState, string> = {
  unsupported: 'Audio is not available in this browser. The text above is complete.',
  idle: '',
  starting: 'Starting audio…',
  speaking: 'Playing',
  paused: 'Paused',
  error: '',
};

export function AudioControls({ readAloud, onToggleReadAloud, state, error, onListen, onPause, onResume, onReplay, onStop }: Props) {
  const unsupported = state === 'unsupported';
  const active = state === 'speaking' || state === 'paused' || state === 'starting';
  return (
    <div className="panel-section" aria-labelledby="audio-label">
      <p className="section-label" id="audio-label">
        Listen
      </p>
      <div className="read-aloud-row">
        <button className="btn btn-small" aria-pressed={readAloud} onClick={onToggleReadAloud} disabled={unsupported}>
          {readAloud ? 'Read aloud: on' : 'Read aloud: off'}
        </button>
        <span className="lock-hint">{readAloud ? 'Each detail you open is read to you.' : 'Turn on to hear each detail as it opens.'}</span>
      </div>
      <div className="audio-row" role="group" aria-label="Audio narration controls">
        <button className="btn btn-small" onClick={onListen} disabled={unsupported || active}>
          Listen
        </button>
        <button className="btn btn-small" onClick={onPause} disabled={state !== 'speaking'}>
          Pause
        </button>
        <button className="btn btn-small" onClick={onResume} disabled={state !== 'paused'}>
          Resume
        </button>
        <button className="btn btn-small" onClick={onReplay} disabled={unsupported || state === 'starting'}>
          Replay
        </button>
        <button className="btn btn-small" onClick={onStop} disabled={!active}>
          Stop
        </button>
      </div>
      <p className="audio-status" role="status" aria-live="polite">
        {state === 'error' ? error : STATUS[state]}
      </p>
    </div>
  );
}
