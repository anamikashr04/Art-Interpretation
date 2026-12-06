import { APP_VERSION, STORAGE_KEYS } from '../config';
import type { LogEvent, LogEventType, SessionRecord } from '../types';

/**
 * Local research log. Events are kept in memory for the current visit only.
 * They are written to this browser's localStorage only in researcher mode
 * (?researcher), for a moderated study session. Nothing is sent anywhere. If storage is not
 * available (private window, blocked site data) events are kept in memory
 * for the current page only, and `storageAvailable` is false.
 *
 * Never logged: video, images, landmarks, feature vectors, gaze coordinates
 * or any confidence values.
 */

function readAll(): SessionRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.sessions);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SessionRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Visitors' sessions are never saved; only a moderated researcher session persists. */
const PERSIST = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('researcher');

function writeAll(sessions: SessionRecord[]): boolean {
  if (!PERSIST) return true;
  try {
    localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(sessions));
    return true;
  } catch {
    return false;
  }
}

function newId(): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `S${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}-${rand}`;
}

class SessionLogger {
  private session: SessionRecord | null = null;
  private startPerf = 0;
  storageAvailable = true;

  constructor() {
    try {
      const k = '__look_closer_probe__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
    } catch {
      this.storageAvailable = false;
    }
    // Read-only, in-memory view of the current visit for automated tests.
    if (typeof window !== 'undefined') (window as unknown as { __artseeSession?: () => SessionRecord | null }).__artseeSession = () => this.session;
  }

  get current(): SessionRecord | null {
    return this.session;
  }

  elapsed(): number {
    return this.session ? Math.round(performance.now() - this.startPerf) : 0;
  }

  start(): SessionRecord {
    if (this.session && !this.session.endedAt) this.end('new_session_started');
    this.startPerf = performance.now();
    this.session = {
      sessionId: newId(),
      startedAt: new Date().toISOString(),
      endedAt: null,
      appVersion: APP_VERSION,
      mode: 'undecided',
      events: [],
      reflection: null,
    };
    this.log('session_start', {
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      userAgent: navigator.userAgent,
    });
    return this.session;
  }

  setMode(mode: SessionRecord['mode']) {
    if (!this.session) return;
    this.session.mode = mode;
    this.persist();
  }

  log(type: LogEventType, data: LogEvent['data'] = {}) {
    if (!this.session) return;
    const event: LogEvent = {
      sessionId: this.session.sessionId,
      seq: this.session.events.length + 1,
      type,
      time: new Date().toISOString(),
      elapsedMs: this.elapsed(),
      data,
    };
    this.session.events.push(event);
    this.persist();
  }

  setReflection(text: string | null) {
    if (!this.session) return;
    this.session.reflection = text && text.trim() ? text.trim() : null;
    this.persist();
  }

  end(reason: string) {
    if (!this.session || this.session.endedAt) return;
    this.log('session_end', { reason });
    this.session.endedAt = new Date().toISOString();
    this.persist();
  }

  private persist() {
    if (!this.session || !this.storageAvailable) return;
    const all = readAll().filter((s) => s.sessionId !== this.session!.sessionId);
    all.push(this.session);
    this.storageAvailable = writeAll(all);
  }

  /** All sessions stored in this browser, including the current one. */
  all(): SessionRecord[] {
    const stored = readAll();
    if (this.session && !stored.some((s) => s.sessionId === this.session!.sessionId)) stored.push(this.session);
    return stored;
  }

  clearAll() {
    try {
      localStorage.removeItem(STORAGE_KEYS.sessions);
    } catch {
      /* ignore */
    }
    if (this.session) this.session.events = [];
  }
}

export const sessionLogger = new SessionLogger();
