import type { AppSettings } from './types';

export const APP_VERSION = '0.1.0-prototype1';

/**
 * Initial interaction parameters. These are design starting points,
 * not experimentally validated values. Researchers can change the
 * dwell threshold and reading hold in researcher mode.
 */
export const DEFAULT_SETTINGS: AppSettings = {
  /** Stable attention needed before an interpretation opens. Spec: about 1.5 to 2 s. */
  dwellMs: 1800,
  /** After an interpretation opens, gaze cannot replace it for this long. */
  readingHoldMs: 4000,
  /** Minimum gap between two gaze-triggered selections. */
  cooldownMs: 1500,
  showRegionOutlines: false,
  /** Visible marker on the painting where the gaze estimate falls, with dwell progress. */
  showGazeMarker: true,
  /** Off until the participant turns it on. */
  readAloud: false,
  lang: 'en',
};

export const GAZE = {
  /** Brief gaps (blinks, noisy frames) shorter than this do not reset dwell. */
  dwellGapToleranceMs: 300,
  /** Hysteresis: the current candidate is kept while gaze stays within this
   *  distance of it (fraction of artwork width). */
  regionMargin: 0.06,
  /** Tracking is reported as temporarily unavailable after this long without a usable face. */
  lostAfterMs: 1500,
  /** Frames with a face required before calibration can begin. */
  faceFramesRequired: 15,
  /** Predictions further than this fraction outside the viewport are treated as invalid. */
  offscreenTolerance: 0.25,
  /** One Euro filter parameters for smoothing gaze estimates (pixels). */
  smoothing: { minCutoff: 0.6, beta: 0.003, dCutoff: 1.0 },
};

export const CALIBRATION = {
  /** Calibration targets as fractions of the viewport. 3 x 3 grid. */
  points: [0.1, 0.5, 0.9].flatMap((y) => [0.1, 0.5, 0.9].map((x) => ({ x, y }))),
  /** Validation targets, not used for fitting. */
  validationPoints: [
    { x: 0.3, y: 0.3 },
    { x: 0.7, y: 0.3 },
    { x: 0.3, y: 0.7 },
    { x: 0.7, y: 0.7 },
  ],
  /** Time for the eyes to settle on a new target before sampling. */
  settleMs: 900,
  /** Sampling window per target. */
  sampleMs: 1100,
  /** Minimum usable face frames per target. */
  minSamplesPerPoint: 8,
  /** A target is retried this many times if too few samples were collected. */
  maxRetriesPerPoint: 2,
  /** Ridge penalties tried during leave-one-target-out model selection. */
  ridgeLambdas: [0.01, 0.1, 1, 10],
};

export const STORAGE_KEYS = {
  sessions: 'look-closer:sessions:v1',
  settings: 'look-closer:settings:v1',
};
