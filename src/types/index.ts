// Shared types for LOOK CLOSER.

/** A point in artwork-relative coordinates: 0..1 across width and height of the painting. */
export interface ArtPoint {
  x: number;
  y: number;
}

/** A closed polygon in artwork-relative coordinates. */
export type Polygon = ArtPoint[];

export interface Artwork {
  title: string;
  artist: string;
  year: string;
  imageSrc: string;
  /** Natural pixel size of the supplied image file. Used only for aspect ratio. */
  naturalWidth: number;
  naturalHeight: number;
  /** Short alt text describing what is visible, for screen readers. */
  altText: string;
}

/**
 * Single source of truth for one interpretation region:
 * geometry, title, interpretation, recommendation link and narration.
 */
export interface Region {
  id: string;
  title: string;
  /** One or more polygons that together make up the region. */
  shapes: Polygon[];
  /** When polygons overlap, the region with the higher priority wins. */
  priority: number;
  /**
   * Panel content, kept in three distinct layers so subjective readings are
   * never presented as facts. Empty layers are not shown or narrated.
   */
  content: RegionContent;
  /** 'draft' until the researcher has reviewed and approved the text. */
  reviewStatus: 'draft' | 'approved';
  /**
   * Optional ordered list of region ids to suggest after this one.
   * Leave empty to use the default exploration order.
   */
  related: string[];
}

export interface ContextItem {
  /** A verified historical or art-historical statement. */
  text: string;
  /** Citation shown with the statement. Required for every context item. */
  source: string;
}

export interface RegionContent {
  /** What can be seen in the painting. Descriptive, not interpretive. */
  observation: string[];
  /** Readings of what the detail may suggest. Presented as interpretation. */
  interpretation: string[];
  /** Verified context, each with a source. */
  context: ContextItem[];
}

/** Participant-facing language for text and narration. */
export type Lang = 'en' | 'hi';

export type InteractionSource = 'gaze' | 'manual' | 'recommendation';

export type ManualMethod = 'pointer' | 'keyboard' | 'list';

export type CameraStatus = 'idle' | 'pending' | 'ready' | 'denied' | 'not-found' | 'error' | 'stopped';

/** Explicit tracking states required by the specification. */
export type TrackingState =
  | 'camera-not-requested'
  | 'camera-permission-pending'
  | 'camera-denied'
  | 'camera-unavailable'
  | 'tracking-initialising'
  /** Camera works but the gaze engine could not load or start. */
  | 'tracking-failed'
  | 'calibration-required'
  | 'calibration-in-progress'
  | 'tracking-active'
  | 'tracking-temporarily-unavailable'
  | 'manual-mode'
  | 'tracking-stopped';

/** Per-frame face measurement extracted from the landmarker. */
export interface FaceFrame {
  /** performance.now() timestamp of the processed video frame. */
  t: number;
  /** Feature vector for gaze regression, or null when no usable face was found. */
  features: number[] | null;
  /** Where the face sits in the camera image, for the positioning guide. */
  position?: FacePosition | null;
}

/** Face position in normalised camera coordinates (not mirrored) and head angles in degrees. */
export interface FacePosition {
  cx: number;
  cy: number;
  /** Face width as a fraction of the camera image width. */
  size: number;
  yaw: number;
  pitch: number;
  roll: number;
}

/** A screen-space gaze estimate in CSS pixels relative to the viewport. */
export interface GazeEstimate {
  t: number;
  x: number;
  y: number;
}

export interface CalibrationResult {
  /** Mean distance between predicted and actual validation targets, in CSS px. */
  meanErrorPx: number;
  /** Same value as a percentage of the viewport diagonal. */
  meanErrorPct: number;
  pointsUsed: number;
  samplesUsed: number;
  /** Share of camera frames in which a usable face was found during calibration (0-100). */
  faceFramePct: number;
  viewport: { width: number; height: number };
  /** Mean validation error on targets inside the painting only, in CSS px (null if the painting area was not used). */
  paintingErrorPx: number | null;
  /** Where the calibration targets were placed. */
  targetLayout: 'painting' | 'screen';
  /** Which fitted model won the accuracy check. */
  method?: 'eyes' | 'head' | 'blend';
  /** How the visitor was asked to point during calibration. */
  pointing?: 'eyes' | 'head';
}

/** Average head position during calibration; used to notice when the visitor moves away from it. */
export interface HeadBaseline {
  cx: number;
  cy: number;
  size: number;
  yaw: number;
  pitch: number;
}

export type HeadDrift = null | 'closer' | 'further' | 'turned' | 'moved';

export type SpeechState = 'unsupported' | 'idle' | 'starting' | 'speaking' | 'paused' | 'error';

export interface ExplorationEntry {
  regionId: string;
  source: InteractionSource;
  /** ms since session start. */
  at: number;
}

// ---------- Research log ----------

export type LogEventType =
  | 'session_start'
  | 'session_end'
  | 'camera_permission'
  | 'tracking_init'
  | 'calibration'
  | 'region_selected_gaze'
  | 'region_selected_manual'
  | 'recommendation_impression'
  | 'recommendation_selected'
  | 'audio'
  | 'gaze_lock'
  | 'tracking_error'
  | 'reflection';

export interface LogEvent {
  sessionId: string;
  seq: number;
  type: LogEventType;
  /** ISO wall-clock time. */
  time: string;
  /** ms since session start. */
  elapsedMs: number;
  data: Record<string, string | number | boolean | null>;
}

export interface SessionRecord {
  sessionId: string;
  startedAt: string;
  endedAt: string | null;
  appVersion: string;
  mode: 'gaze' | 'manual' | 'undecided';
  events: LogEvent[];
  /** Optional free-text reflection. Stored locally only. */
  reflection: string | null;
}

export interface AppSettings {
  dwellMs: number;
  readingHoldMs: number;
  cooldownMs: number;
  showRegionOutlines: boolean;
  showGazeMarker: boolean;
  /** Read each newly opened detail aloud automatically (participant's choice). */
  readAloud: boolean;
  /** Language of the detail text and narration. */
  lang: Lang;
}
