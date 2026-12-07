import type { AppSettings } from './types';

export const APP_VERSION = '0.1.0-prototype1';

/**
 * Initial interaction parameters. These are design starting points,
 * not experimentally validated values. Researchers can change the
 * dwell threshold and reading hold in researcher mode.
 */
export const DEFAULT_SETTINGS: AppSettings = {
  /** Stable attention needed before an interpretation opens. Spec: about 1.5 to 2 s. */
  dwellMs: 1300,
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
  dwellGapToleranceMs: 600,
  /** A glance at a neighbouring detail shorter than this does not reset dwell. */
  dwellSwitchToleranceMs: 250,
  /** Lenient selection: radius of the gaze area = calibration error x this, clamped (px). */
  areaRadiusOfError: 0.6,
  areaRadiusMinPx: 35,
  areaRadiusMaxPx: 140,
  /** Hysteresis: the current candidate is kept while gaze stays within this
   *  distance of it (fraction of artwork width). */
  regionMargin: 0.06,
  /** Tracking is reported as temporarily unavailable after this long without a usable face. */
  lostAfterMs: 2500,
  /** Frames with a face required before calibration can begin. */
  faceFramesRequired: 15,
  /** Predictions further than this fraction outside the viewport are treated as invalid. */
  offscreenTolerance: 0.4,
  /** One Euro filter parameters for smoothing gaze estimates (pixels). */
  smoothing: { minCutoff: 0.4, beta: 0.002, dCutoff: 1.0 },
};

/**
 * Head movement after calibration. The gaze model is fitted with the head in
 * one place; leaning or turning towards the reader panel shifts the estimate.
 * If the head stays this far from its calibration position, the visitor is
 * asked to move back or re-centre. Practical starting points, not validated.
 */
export const HEAD_DRIFT = {
  shift: 0.07, // face centre moved, as a fraction of the camera image
  sizeRatio: 0.18, // face width changed by more than 18% (closer / further)
  angle: 8, // degrees of yaw or pitch away from calibration
  holdMs: 1500, // must last this long before the notice shows
};

/** One-dot re-centre: corrects a constant offset without a full calibration. */
export const RECENTRE = { settleMs: 800, sampleMs: 1400, minSamples: 8 };

export const CALIBRATION = {
  /**
   * Full-screen fallback targets (narrow screens), as fractions of the viewport.
   * On wide screens the targets follow the painting instead: see calibrationTargets().
   */
  points: [0.1, 0.5, 0.9].flatMap((y) => [0.1, 0.5, 0.9].map((x) => ({ x, y }))),
  /** Validation targets, not used for fitting. */
  validationPoints: [
    { x: 0.3, y: 0.3 },
    { x: 0.7, y: 0.3 },
    { x: 0.3, y: 0.7 },
    { x: 0.7, y: 0.7 },
  ],
  /** Time for the eyes to settle on a new target before sampling. */
  settleMs: 800,
  /** Sampling window per target. */
  sampleMs: 1000,
  /** Minimum usable face frames per target. */
  minSamplesPerPoint: 6,
  /** A target is retried this many times if too few samples were collected. */
  maxRetriesPerPoint: 2,
  /** Ridge penalties tried during leave-one-target-out model selection. */
  ridgeLambdas: [0.01, 0.1, 1, 10],
};

export const STORAGE_KEYS = {
  sessions: 'look-closer:sessions:v1',
  settings: 'look-closer:settings:v1',
};
