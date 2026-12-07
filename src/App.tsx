import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArtworkViewer, type DebugInfo, type HighlightHandle } from './components/ArtworkViewer';
import { CalibrationScreen } from './components/CalibrationScreen';
import { CameraPermission } from './components/CameraPermission';
import { ExplorationSummary } from './components/ExplorationSummary';
import { Reader } from './components/Reader';
import { ResearcherPanel } from './components/ResearcherPanel';
import { WelcomeScreen } from './components/WelcomeScreen';
import { SelfView } from './components/SelfView';
import { Splash } from './components/Splash';
import { DEFAULT_SETTINGS, GAZE, STORAGE_KEYS } from './config';
import { ARTWORK } from './data/artwork';
import { UI } from './i18n';
import { DEFAULT_ORDER, REGION_BY_ID, REGIONS } from './data/regions';
import { useCamera } from './hooks/useCamera';
import { useGazeTracking } from './hooks/useGazeTracking';
import { useNarration } from './hooks/useNarration';
import { DwellDetector } from './services/dwell';
import { recommendSmart } from './services/recommendationEngine';
import { visitStats } from './services/archetype';
import { areaCandidate, viewportToArtwork } from './services/regionMapping';
import { sessionLogger } from './services/sessionLogger';
import type { AppSettings, ExplorationEntry, InteractionSource, Lang, ManualMethod, TrackingState } from './types';

type Screen = 'welcome' | 'camera' | 'calibration' | 'experience' | 'summary' | 'end';
type Mode = 'gaze' | 'manual';

const RESEARCHER = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('researcher');
const ASPECT = ARTWORK.naturalHeight / ARTWORK.naturalWidth;

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<AppSettings>;
      // Older versions saved a 1800 ms dwell; move them to the new, more lenient default.
      if (saved.dwellMs !== undefined && saved.dwellMs >= 1800) delete saved.dwellMs;
      return { ...DEFAULT_SETTINGS, ...saved };
    }
  } catch {
    /* storage unavailable */
  }
  return { ...DEFAULT_SETTINGS };
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('welcome');
  const [showSplash, setShowSplash] = useState(true);
  const [mode, setMode] = useState<Mode>('manual');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedSource, setSelectedSource] = useState<InteractionSource | null>(null);
  const [history, setHistory] = useState<ExplorationEntry[]>([]);
  const [summaryAt, setSummaryAt] = useState(0);
  const [locked, setLocked] = useState(false);
  const [flash, setFlash] = useState<{ regionId: string; key: number } | null>(null);
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [researcherOpen, setResearcherOpen] = useState(false);
  const [debug, setDebug] = useState<DebugInfo | null>(null);
  const [resizeNotice, setResizeNotice] = useState(false);
  /** One-dot re-centre in progress: the dot position on screen. */
  const [recentreDot, setRecentreDot] = useState<{ x: number; y: number } | null>(null);
  const recentringRef = useRef(false);
  const calibrationErrRef = useRef<number | null>(null);
  const recentreAbort = useRef<AbortController | null>(null);

  const camera = useCamera();
  const tracking = useGazeTracking();
  calibrationErrRef.current = tracking.calibration?.meanErrorPx ?? null;

  const frameRef = useRef<HTMLDivElement | null>(null);
  const markerRef = useRef<HTMLDivElement | null>(null);
  const highlightRef = useRef<HighlightHandle | null>(null);
  const selectedRef = useRef<string | null>(null);
  const selectedAtRef = useRef(0);
  const lockedRef = useRef(false);
  const settingsRef = useRef(settings);
  const detectorRef = useRef(new DwellDetector({ dwellMs: settings.dwellMs, gapToleranceMs: GAZE.dwellGapToleranceMs, switchToleranceMs: GAZE.dwellSwitchToleranceMs, cooldownMs: settings.cooldownMs }));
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
  const speech = useNarration((action, detail) => {
    sessionLogger.log('audio', { action, regionId: selectedRef.current, detail: detail ?? null });
  });
  const speechActiveRef = useRef(false);
  const speechStopRef = useRef(speech.stop);
  speechStopRef.current = speech.stop;
  const speechPlayRef = useRef(speech.play);
  speechPlayRef.current = speech.play;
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
      if (changed && settingsRef.current.readAloud) speechPlayRef.current(REGION_BY_ID[regionId], settingsRef.current.lang, 'auto');
    },
    [],
  );

  const explored = useMemo(() => new Set(history.map((h) => h.regionId)), [history]);
  // Smarter rule-based suggestion: uses time spent per detail (recomputed when the detail changes).
  const smart = useMemo(() => {
    const st = visitStats(history, sessionLogger.elapsed());
    return recommendSmart(REGIONS, DEFAULT_ORDER, selectedId, new Map(st.details.map((d) => [d.regionId, d.seconds])));
  }, [selectedId, history]);
  const suggestion = smart?.region ?? null;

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
      const blocked = recentringRef.current || lockedRef.current || (selectedRef.current !== null && performance.now() - selectedAtRef.current < s.readingHoldMs);

      let candidateId: string | null = null;
      let onPainting = false;
      const frame = frameRef.current;
      if (est && frame) {
        const rect = frame.getBoundingClientRect();
        const p = viewportToArtwork(est.x, est.y, rect);
        if (p) {
          onPainting = p.x >= -0.08 && p.x <= 1.08 && p.y >= -0.05 && p.y <= 1.05;
          // Lenient selection: the larger the calibration error, the larger the gaze "area".
          const errPx = calibrationErrRef.current ?? 80;
          const rPx = Math.min(GAZE.areaRadiusMaxPx, Math.max(GAZE.areaRadiusMinPx, errPx * GAZE.areaRadiusOfError));
          const cp = { x: Math.min(1, Math.max(0, p.x)), y: Math.min(1, Math.max(0, p.y)) };
          candidateId = onPainting ? areaCandidate(REGIONS, cp, detector.progress(t).candidateId, rPx / rect.width, ASPECT)?.id ?? null : null;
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

      // Soft highlight of the detail being looked at; grows as dwell builds.
      {
        const pr = detector.progress(t);
        if (!blocked && pr.candidateId && onPainting) {
          highlightRef.current?.set(pr.candidateId, 0.25 + 0.75 * Math.min(1, pr.heldMs / s.dwellMs));
        } else {
          highlightRef.current?.set(null, 0);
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
      highlightRef.current?.set(null, 0);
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
    setSummaryAt(sessionLogger.elapsed());
    setScreen('summary');
  };

  const endSession = (reflection: string) => {
    const has = reflection.trim().length > 0;
    sessionLogger.setReflection(has ? reflection : null);
    sessionLogger.log('reflection', { completed: has, question: UI[settings.lang].reflection, lang: settings.lang });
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
    if (next && selected) speech.play(selected, settings.lang, 'auto');
    if (!next) speech.stop();
  };

  const changeLang = (lang: Lang) => {
    if (lang === settings.lang) return;
    const active = speech.state === 'speaking' || speech.state === 'paused' || speech.state === 'starting';
    updateSettings({ ...settings, lang });
    sessionLogger.log('audio', { action: `language_${lang}`, regionId: selectedId });
    if (selected && (active || settings.readAloud)) speech.play(selected, lang, 'auto');
  };

  const toggleLock = () => {
    const next = !locked;
    setLocked(next);
    lockedRef.current = next;
    detectorRef.current.reset();
    sessionLogger.log('gaze_lock', { locked: next, regionId: selectedId });
  };

  // Keyboard shortcuts on the painting screen: R read aloud, L lock gaze, Space pause/resume.
  const shortcutRef = useRef<(e: KeyboardEvent) => void>(() => undefined);
  shortcutRef.current = (e: KeyboardEvent) => {
    if (screen !== 'experience' || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = e.key.toLowerCase();
    if (k === 'r') toggleReadAloud();
    else if (k === 'l' && mode === 'gaze') toggleLock();
    else if (k === ' ' && (speech.state === 'speaking' || speech.state === 'paused')) {
      e.preventDefault();
      if (speech.state === 'paused') speech.resume();
      else speech.pause();
    }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => shortcutRef.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  // ---------- Render ----------
  const researcherButton = RESEARCHER && (
    <button className="text-btn" onClick={() => setResearcherOpen(true)}>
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

  if (showSplash) return <Splash onDone={() => setShowSplash(false)} />;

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
        getPosition={tracking.getPosition}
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
    return <ExplorationSummary history={history} endedAt={summaryAt} onFinish={endSession} lang={settings.lang} />;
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

  const L = UI[settings.lang];
  const startRecentre = async () => {
    const frame = frameRef.current;
    if (!frame || recentringRef.current) return;
    const r = frame.getBoundingClientRect();
    // Centre of the painting, between Damayanti and the swan.
    const dot = { x: r.left + r.width * 0.5, y: r.top + r.height * 0.4 };
    recentreAbort.current?.abort();
    const ac = new AbortController();
    recentreAbort.current = ac;
    recentringRef.current = true;
    setRecentreDot(dot);
    sessionLogger.log('calibration', { phase: 'recentre-started', drift: tracking.drift });
    try {
      const offset = await tracking.recentre(dot, ac.signal);
      sessionLogger.log('calibration', { phase: offset === null ? 'recentre-failed' : 'recentre-done', offsetPx: offset });
    } catch {
      sessionLogger.log('calibration', { phase: 'recentre-cancelled' });
    } finally {
      recentringRef.current = false;
      setRecentreDot(null);
    }
  };
  const driftText = tracking.drift ? L.drift[tracking.drift] : null;

  // Experience: the painting at full height, one quiet text column beside it.
  const status: { tone: 'on' | 'warn' | 'off'; text: string } =
    mode === 'manual'
      ? { tone: 'off', text: UI[settings.lang].statusManual }
      : trackingState === 'tracking-active'
        ? { tone: 'on', text: UI[settings.lang].statusOn }
        : trackingState === 'tracking-temporarily-unavailable'
          ? { tone: 'warn', text: UI[settings.lang].statusLost }
          : { tone: 'off', text: UI[settings.lang].statusOff };

  return (
    <div className="gallery">
      <ArtworkViewer
        regions={REGIONS}
        frameRef={frameRef}
        highlightRef={highlightRef}
        selectedId={selectedId}
        flash={flash}
        onSelect={(id) => select(id, 'manual', { method: 'pointer' satisfies ManualMethod })}
        onPoint={mode === 'gaze' ? tracking.nudge : undefined}
        debug={RESEARCHER ? debug : null}
      />
      <Reader
        gazeMode={mode === 'gaze'}
        status={status}
        notice={mode !== 'gaze' ? null : resizeNotice ? L.notice : driftText}
        onRecentre={mode === 'gaze' && tracking.hasModel ? startRecentre : undefined}
        regions={REGIONS}
        selected={selected}
        selectedSource={selectedSource}
        explored={explored}
        suggestion={suggestion}
        suggestionReason={smart ? { reason: smart.reason, theme: smart.theme } : null}
        readAloud={settings.readAloud}
        locked={locked}
        speech={{ state: speech.state, error: speech.error }}
        onToggleReadAloud={toggleReadAloud}
        onToggleLock={toggleLock}
        onPause={speech.pause}
        onResume={speech.resume}
        onReplay={() => selected && speech.play(selected, settings.lang, 'replay')}
        lang={settings.lang}
        onLangChange={changeLang}
        audioSource={speech.source}
        onManualSelect={(id, method) => select(id, 'manual', { method })}
        onRecommendationSelect={(id) => select(id, 'recommendation')}
        onRecalibrate={() => setScreen('calibration')}
        onEnableTracking={() => setScreen('camera')}
        onFinish={finish}
        extraAction={researcherButton || undefined}
      />
      {mode === 'gaze' && <div ref={markerRef} className="gaze-marker" style={{ display: 'none' }} aria-hidden="true" />}
      {mode === 'gaze' && !recentreDot && <SelfView stream={camera.stream} facePresent={tracking.facePresent} lang={settings.lang} />}
      {recentreDot && (
        <div className="recentre" role="dialog" aria-label={L.recentring}>
          <div className="calib-dot" data-state="sample" style={{ left: recentreDot.x, top: recentreDot.y }} aria-hidden="true" />
          <p className="recentre-text" role="status">{L.recentring}</p>
        </div>
      )}
      {researcherPanel}
    </div>
  );
}
