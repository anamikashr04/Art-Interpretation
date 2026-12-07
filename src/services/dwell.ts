/**
 * Dwell detector. Pure and time-injected so it can be unit tested.
 *
 * Feed it one observation per gaze estimate:
 *   - `candidateId`: the region under the (smoothed) gaze, or null
 *   - `valid`: whether a usable gaze estimate exists for this frame
 *
 * It fires when the same candidate has been held for `dwellMs`, tolerating
 * short gaps (blinks, single noisy frames) up to `gapToleranceMs`. After a
 * trigger it will not fire again until `cooldownMs` has passed, and it never
 * fires for the region that is already active.
 */
export interface DwellOptions {
  dwellMs: number;
  gapToleranceMs: number;
  cooldownMs: number;
  /** A different region for less than this long is treated as noise (default: gapToleranceMs). */
  switchToleranceMs?: number;
}

export interface DwellTrigger {
  regionId: string;
  /** Measured dwell duration at the moment of triggering. */
  dwellMs: number;
}

export class DwellDetector {
  private candidate: string | null = null;
  private since = 0;
  private lastSeen = 0;
  private lastTrigger = -Infinity;
  private opts: DwellOptions;

  constructor(opts: DwellOptions) {
    this.opts = { ...opts };
  }

  setOptions(opts: Partial<DwellOptions>) {
    this.opts = { ...this.opts, ...opts };
  }

  reset() {
    this.candidate = null;
    this.since = 0;
    this.lastSeen = 0;
  }

  /** Current candidate and how long it has been held (for debugging displays). */
  progress(now: number): { candidateId: string | null; heldMs: number } {
    return { candidateId: this.candidate, heldMs: this.candidate ? now - this.since : 0 };
  }

  update(now: number, candidateId: string | null, valid: boolean, activeRegionId: string | null): DwellTrigger | null {
    if (valid && candidateId) {
      if (candidateId === this.candidate) {
        this.lastSeen = now;
      } else if (this.candidate && now - this.lastSeen <= (this.opts.switchToleranceMs ?? this.opts.gapToleranceMs)) {
        // A different region for a moment: treat as noise until the gap tolerance passes.
        return null;
      } else {
        this.candidate = candidateId;
        this.since = now;
        this.lastSeen = now;
      }
    } else {
      // No usable estimate or no region. Keep the candidate during short gaps only.
      if (this.candidate && now - this.lastSeen > this.opts.gapToleranceMs) this.reset();
      return null;
    }

    const held = now - this.since;
    if (
      this.candidate &&
      held >= this.opts.dwellMs &&
      this.candidate !== activeRegionId &&
      now - this.lastTrigger >= this.opts.cooldownMs
    ) {
      const trigger = { regionId: this.candidate, dwellMs: Math.round(held) };
      this.lastTrigger = now;
      this.reset();
      return trigger;
    }
    return null;
  }
}
