import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArtworkViewer, type DebugInfo } from './components/ArtworkViewer';
import { CalibrationScreen } from './components/CalibrationScreen';
import { CameraPermission } from './components/CameraPermission';
import { ExplorationSummary } from './components/ExplorationSummary';
import { InterpretationPanel } from './components/InterpretationPanel';
import { ResearcherPanel } from './components/ResearcherPanel';
import { WelcomeScreen } from './components/WelcomeScreen';
import { DEFAULT_SETTINGS, GAZE, STORAGE_KEYS } from './config';
import { ARTWORK, REFLECTION_QUESTION } from './data/artwork';
import { DEFAULT_ORDER, REGION_BY_ID, REGIONS } from './data/regions';
import { useCamera } from './hooks/useCamera';
import { useGazeTracking } from './hooks/useGazeTracking';
import { useSpeechSynthesis } from './hooks/useSpeechSynthesis';
import { DwellDetector } from './services/dwell';
import { narrationText } from './services/panelContent';
import { recommend } from './services/recommendationEngine';
import { findCandidate, viewportToArtwork } from './services/regionMapping';
import { sessionLogger } from './services/sessionLogger';
import type { AppSettings, ExplorationEntry, InteractionSource, ManualMethod, TrackingState } from './types';

type Screen = 'welcome' | 'camera' | 'calibration' | 'experience' | 'summary' | 'end';
type Mode = 'gaze' | 'manual';

const RESEARCHER = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('researcher');
const ASPECT = ARTWORK.naturalHeight / ARTWORK.naturalWidth;

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    if (raw) return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    /* storage unavailable */
  }
  return { ...DEFAULT_SETTINGS };
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('welcome');
  const [mode, setMode] = useState<Mode>('manual');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedSource, setSelectedSource] = useState<InteractionSource | null>(null);
  const [history, setHistory] = useState<ExplorationEntry[]>([]);
  const [locked, setLocked] = useState(false);
  const [flash, setFlash] = useState<{ regionId: string; key: number } | null>(null);
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [researcherOpen, setResearcherOpen] = useState(false);
  const [debug, setDebug] = useState<DebugInfo | null>(null);
  const [resizeNotice, setResizeNotice] = useState(false);

  const camera = useCamera();
  const tracking = useGazeTracking();

  const frameRef = useRef<HTMLDivElement | null>(null);
  const markerRef = useRef<HTMLDivElement | null>(null);
  const selectedRef = useRef<string | null>(null);
  const selectedAtRef = useRef(0);
  const lockedRef = useRef(false);
  const settingsRef = useRef(settings);
  const detectorRef = useRef(new DwellDetector({ dwellMs: settings.dwellMs, gapToleranceMs: GAZE.dwellGapToleranceMs, cooldownMs: settings.cooldownMs }));
  const lastDebugAt = useRef(0);

  selectedRef.current = selectedId;
  lockedRef.current = locked;
  settingsRef.current = settings;

  // ---------- Settings ----------
  const updateSettings = (s: AppSettings) => {
    setSettings(s);
    detectorRef.current.setOptions({ dwellMs: s.dwellMs, cooldownMs: s.cooldownMs });
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(s));
    } catch {
      /* ignore */
    }
  };

  // ---------- Narration ----------
  const speech = useSpeechSynthesis((action, detail) => {
    sessionLogger.log('audio', { action, regionId: selectedRef.current, detail: detail ?? null });
  });
  const speechActiveRef = useRef(false);
  const speechStopRef = useRef(speech.stop);
  speechStopRef.current = speech.stop;
  const speechSpeakRef = useRef(speech.speak);
  speechSpeakRef.current = speech.speak;
  speechActiveRef.current = speech.state === 'speaking' || speech.state === 'paused' || speech.state === 'starting';

  const selected = selectedId ? REGION_BY_ID[selectedId] ?? null : null;

  // ---------- Selection (single entry point for all sources) ----------
  const select = useCallback(
    (regionId: string, source: InteractionSource, extra: Record<string, string | number> = {}) => {
      if (!REGION_BY_ID[regionId]) return;
      const changed = regionId !== selectedRef.current;
      if (changed && speechActiveRef.current) speechStopRef.current();
      if (source === 'gaze') sessionLogger.log('region_selected_gaze', { regionId, ...extra });
      else if (source === 'manual') sessionLogger.log('region_selected_manual', { regionId, repeat: !changed, ...extra });
      else sessionLogger.log('recommendation_selected', { regionId, repeat: !changed });

      selectedRef.current = regionId;
      selectedAtRef.current = performance.now();
      setSelectedId(regionId);
      setSelectedSource(source);
      setHistory((h) => [...h, { regionId, source, at: sessionLogger.elapsed() }]);
      setFlash({ regionId, key: performance.now() });
      detectorRef.current.reset();
      // Read-aloud mode (turned on by the participant): each newly opened
      // detail is read automatically, exactly as displayed.
      if (changed && settingsRef.current.readAloud) speechSpeakRef.current(narrationText(REGION_BY_ID[regionId]), 'auto');
    },
    [],
  );

  const explored = useMemo(() => new Set(history.map((h) => h.regionId)), [history]);
  const suggestion = useMemo(() => recommend(REGIONS, DEFAULT_ORDER, selectedId, explored), [selectedId, explored]);

  // Log each new suggestion shown (impression), separately from selections.
  const lastImpression = useRef<string | null>(null);
  useEffect(() => {
    if (screen !== 'experience') return;
    const id = suggestion?.id ?? '(complete)';
    if (lastImpression.current === id) return;
    lastImpression.current = id;
    sessionLogger.log('recommendation_impression', { regionId: suggestion?.id ?? null, complete: !suggestion });
  }, [suggestion, screen]);

  // ---------- Gaze -> region -> dwell -> interpretation ----------
  useEffect(() => {
    if (screen !== 'experience' || mode !== 'gaze' || !tracking.hasModel) return;
    const detector = detectorRef.current;
    detector.reset();
    const unsub = tracking.subscribeGaze((est, t) => {
      const s = settingsRef.current;
      // Gaze keeps updating the detail as the visitor looks around. Only Gaze
      // Lock and a short reading hold after each change stop it.
      const blocked = lockedRef.current || (selectedRef.current !== null && performance.now() - selectedAtRef.current < s.readingHoldMs);

      let candidateId: string | null = null;
      let onPainting = false;
      const frame = frameRef.current;
      if (est && frame) {
        const p = viewportToArtwork(est.x, est.y, frame.getBoundingClientRect());
        if (p) {
          onPainting = p.x >= -0.03 && p.x <= 1.03 && p.y >= -0.02 && p.y <= 1.02;
          candidateId = findCandidate(REGIONS, p, detector.progress(t).candidateId, GAZE.regionMargin, ASPECT)?.id ?? null;
        }
      }
      // The painting is the only tracking area: outline it while gaze is on it.
      if (frame) frame.dataset.gaze = onPainting ? 'on' : 'off';

      if (blocked) {
        detector.reset();
      } else {
        const trig = detector.update(t, candidateId, est !== null, selectedRef.current);
        if (trig) select(trig.regionId, 'gaze', { dwellMs: trig.dwellMs });
      }

      // Visible gaze marker with dwell progress (no coordinates are logged).
      const marker = markerRef.current;
      if (marker) {
        if (est && onPainting && s.showGazeMarker) {
          const pr = detector.progress(t);
          const progress = blocked || !pr.candidateId ? 0 : Math.min(1, pr.heldMs / s.dwellMs);
          marker.style.display = 'block';
          marker.style.transform = `translate(${Math.round(est.x)}px, ${Math.round(est.y)}px)`;
          marker.style.setProperty('--p', progress.toFixed(3));
          marker.dataset.state = blocked ? 'blocked' : 'tracking';
        } else {
          marker.style.display = 'none';
        }
      }

      if (s.showRegionOutlines && t - lastDebugAt.current > 100) {
        lastDebugAt.current = t;
        const pr = detector.progress(t);
        setDebug({ showOutlines: true, candidateId: blocked ? candidateId : pr.candidateId, heldMs: pr.heldMs });
      }
    });
    return () => {
      unsub();
      detector.reset();
    };
  }, [screen, mode, tracking.hasModel, tracking.subscribeGaze, select]);

  useEffect(() => {
    if (!settings.showRegionOutlines) setDebug(null);
    else if (mode === 'manual') setDebug({ showOutlines: true, candidateId: null, heldMs: 0 });
  }, [settings.showRegionOutlines, mode]);

  // Log loss and recovery of tracking during the experience.
  const prevLost = useRef(false);
  useEffect(() => {
    if (screen !== 'experience' || mode !== 'gaze') return;
    if (tracking.lost !== prevLost.current) {
      prevLost.current = tracking.lost;
      sessionLogger.log('tracking_error', { kind: tracking.lost ? 'face_not_visible' : 'tracking_restored' });
    }
  }, [tracking.lost, screen, mode]);

  // Warn if the window size changes after calibration (estimates are viewport-based).
  useEffect(() => {
    if (screen !== 'experience' || mode !== 'gaze' || !tracking.calibration) return;
    const cal = tracking.calibration.viewport;
    const check = () => {
      const changed = Math.abs(window.innerWidth - cal.width) > cal.width * 0.02 || Math.abs(window.innerHeight - cal.height) > cal.height * 0.02;
      setResizeNotice(changed);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [screen, mode, tracking.calibration]);

  // Close the session if the page is closed or refreshed.
  useEffect(() => {
    const onUnload = () => {
      sessionLogger.end('page_unload');
      try {
        window.speechSynthesis?.cancel();
      } catch {
        /* ignore */
      }
    };
    window.addEventListener('pagehide', onUnload);
    return () => window.removeEventListener('pagehide', onUnload);
  }, []);

  // ---------- Tracking state (explicit) ----------
  const trackingState: TrackingState = (() => {
    if (mode === 'manual' && (screen === 'experience' || screen === 'summary')) return 'manual-mode';
    switch (camera.status) {
      case 'idle':
        return 'camera-not-requested';
      case 'pending':
        return 'camera-permission-pending';
      case 'denied':
        return 'camera-denied';
      case 'not-found':
      case 'error':
        return 'camera-unavailable';
      case 'stopped':
        return 'tracking-stopped';
    }
    if (tracking.engineStatus === 'error') return 'tracking-failed';
    if (tracking.engineStatus !== 'ready') return 'tracking-initialising';
    if (!tracking.hasModel) return screen === 'calibration' ? 'calibration-in-progress' : 'calibration-required';
    return tracking.lost ? 'tracking-temporarily-unavailable' : 'tracking-active';
  })();

  // If the camera fails mid-experience, fall back to manual selection.
  useEffect(() => {
    if (screen === 'experience' && mode === 'gaze' && (camera.status === 'error' || tracking.engineStatus === 'error')) {
      sessionLogger.log('tracking_error', { kind: camera.status === 'error' ? 'camera_stopped' : 'engine_error' });
      tracking.shutdown();
      camera.stop();
      setLocked(false);
      setMode('manual');
      sessionLogger.setMode('manual');
    }
  }, [camera.status, tracking.engineStatus, screen, mode, tracking, camera]);

  // ---------- Flow handlers ----------
  const begin = () => {
    sessionLogger.start();
    setScreen('camera');
  };

  const enableCamera = async () => {
    sessionLogger.log('camera_permission', { status: 'requested' });
    const { stream, status } = await camera.start();
    sessionLogger.log('camera_permission', { status });
    if (!stream) return;
    sessionLogger.log('tracking_init', { status: 'started' });
    const ok = await tracking.init(stream);
    sessionLogger.log('tracking_init', { status: ok ? 'ready' : 'failed' });
  };

  const stopTracking = () => {
    tracking.shutdown();
    camera.stop();
  };

  const goManual = () => {
    stopTracking();
    setLocked(false);
    setMode('manual');
    sessionLogger.setMode('manual');
    setScreen('experience');
  };

  const startGazeExperience = () => {
    setMode('gaze');
    sessionLogger.setMode('gaze');
    setResizeNotice(false);
    setScreen('experience');
  };

  const finish = () => {
    speech.stop(true);
    stopTracking();
    sessionLogger.log('tracking_init', { status: 'stopped' });
    setScreen('summary');
  };

  const endSession = (reflection: string) => {
    const has = reflection.trim().length > 0;
    sessionLogger.setReflection(has ? reflection : null);
    sessionLogger.log('reflection', { completed: has, question: REFLECTION_QUESTION });
    sessionLogger.end('finished');
    setScreen('end');
  };

  const restart = () => {
    setSelectedId(null);
    setSelectedSource(null);
    setHistory([]);
    setLocked(false);
    setFlash(null);
    setMode('manual');
    lastImpression.current = null;
    prevLost.current = false;
    setScreen('welcome');
  };

  const toggleReadAloud = () => {
    const next = !settings.readAloud;
    updateSettings({ ...settings, readAloud: next });
    sessionLogger.log('audio', { action: next ? 'read_aloud_on' : 'read_aloud_off', regionId: selectedId });
    if (next && selected) speech.speak(narrationText(selected), 'auto');
    if (!next) speech.stop();
  };

  const toggleLock = () => {
    const next = !locked;
    setLocked(next);
    lockedRef.current = next;
    detectorRef.current.reset();
    sessionLogger.log('gaze_lock', { locked: next, regionId: selectedId });
  };

  // ---------- Render ----------
  const researcherButton = RESEARCHER && (
    <button className="btn btn-small btn-quiet" onClick={() => setResearcherOpen(true)}>
      Researcher
    </button>
  );

  const researcherPanel = RESEARCHER && (
    <ResearcherPanel
      open={researcherOpen}
      onClose={() => setResearcherOpen(false)}
      settings={settings}
      onSettings={updateSettings}
      trackingState={trackingState}
      calibration={tracking.calibration}
      delegate={tracking.delegate}
      takeStats={tracking.takeStats}
    />
  );

  if (screen === 'welcome') {
    return (
      <>
        <WelcomeScreen onBegin={begin} />
        {RESEARCHER && <div style={{ position: 'fixed', left: 16, bottom: 16 }}>{researcherButton}</div>}
        {researcherPanel}
      </>
    );
  }

  if (screen === 'camera') {
    return (
      <CameraPermission
        cameraStatus={camera.status}
        cameraError={camera.error}
        engineStatus={tracking.engineStatus}
        engineError={tracking.engineError}
        stream={camera.stream}
        faceReady={tracking.faceReady}
        facePresent={tracking.facePresent}
        onEnable={enableCamera}
        onContinueWithout={goManual}
        onStartCalibration={() => setScreen('calibration')}
      />
    );
  }

  if (screen === 'calibration') {
    return (
      <CalibrationScreen
        calibrate={tracking.calibrate}
        facePresent={tracking.facePresent}
        onLog={(status, data) => sessionLogger.log('calibration', { status, ...(data ?? {}) })}
        onContinue={startGazeExperience}
        onManual={goManual}
      />
    );
  }

  if (screen === 'summary') {
    return <ExplorationSummary history={history} onFinish={endSession} />;
  }

  if (screen === 'end') {
    return (
      <main className="screen-center">
        <div className="intro">
          <h2>Thank you for taking part.</h2>
          <p className="lead">The camera is off and this session has ended.</p>
          <div className="actions">
            <button className="btn btn-primary" onClick={restart} autoFocus>
              Start a new session
            </button>
            {researcherButton}
          </div>
        </div>
        {researcherPanel}
      </main>
    );
  }

  // Experience
  const pill: { tone: 'on' | 'warn' | 'off'; text: string } =
    mode === 'manual'
      ? { tone: 'off', text: 'Manual selection' }
      : trackingState === 'tracking-active'
        ? { tone: 'on', text: locked ? 'Eye tracking on · locked' : 'Eye tracking on' }
        : trackingState === 'tracking-temporarily-unavailable'
          ? { tone: 'warn', text: 'Eye tracking paused: face not visible' }
          : { tone: 'off', text: 'Eye tracking off' };

  return (
    <div className="experience">
      <header className="topbar">
        <div className="topbar-title">
          <span className="wordmark">Look Closer</span>
          <span className="topbar-art">
            <strong>{ARTWORK.title}</strong> · {ARTWORK.artist}, {ARTWORK.year}
          </span>
        </div>
        <div className="topbar-actions">
          <span className="tracking-pill" data-tone={pill.tone} role="status" aria-live="polite">
            <span className="dot" aria-hidden="true" />
            {pill.text}
          </span>
          {mode === 'gaze' ? (
            <button className="btn btn-small btn-quiet" onClick={() => setScreen('calibration')}>
              Recalibrate
            </button>
          ) : (
            <button className="btn btn-small btn-quiet" onClick={() => setScreen('camera')}>
              Turn on eye tracking
            </button>
          )}
          {researcherButton}
          <button className="btn btn-small" onClick={finish}>
            Finish
          </button>
        </div>
      </header>

      {resizeNotice && mode === 'gaze' && (
        <div className="notice" role="status">
          <span>The window size changed after calibration. Eye tracking may be less accurate.</span>
          <button className="btn btn-small btn-quiet" onClick={() => setScreen('calibration')}>
            Recalibrate
          </button>
        </div>
      )}

      <div className="stage-grid">
        <ArtworkViewer
          regions={REGIONS}
          frameRef={frameRef}
          flash={flash}
          onSelect={(id) => select(id, 'manual', { method: 'pointer' satisfies ManualMethod })}
          debug={RESEARCHER ? debug : null}
          gazeMode={mode === 'gaze'}
        />
        <InterpretationPanel
          gazeMode={mode === 'gaze'}
          regions={REGIONS}
          selected={selected}
          selectedSource={selectedSource}
          explored={explored}
          suggestion={suggestion}
          locked={locked}
          speech={{ state: speech.state, error: speech.error }}
          onListen={() => selected && speech.speak(narrationText(selected), 'listen')}
          onPause={speech.pause}
          onResume={speech.resume}
          onReplay={() => selected && speech.speak(narrationText(selected), 'replay')}
          onStop={() => speech.stop()}
          onToggleLock={toggleLock}
          readAloud={settings.readAloud}
          onToggleReadAloud={toggleReadAloud}
          onManualSelect={(id, method) => select(id, 'manual', { method })}
          onRecommendationSelect={(id) => select(id, 'recommendation')}
        />
      </div>

      {mode === 'gaze' && <div ref={markerRef} className="gaze-marker" style={{ display: 'none' }} aria-hidden="true" />}
      {researcherPanel}
    </div>
  );
}
