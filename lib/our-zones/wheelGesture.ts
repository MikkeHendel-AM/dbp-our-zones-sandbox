/**
 * Splits a continuous wheel stream into gestures.
 *
 * Trackpads keep emitting momentum events for 1–2s after the fingers lift, so
 * "wait for silence" alone makes follow-up swipes feel dead. Momentum only ever
 * decays, so a new swipe is detected when, after the deltas have started to
 * decay, they clearly rise again. A pause or a direction change also starts one.
 */

export interface WheelGestureOptions {
  /** Silence (ms) that always ends a gesture. */
  gapMs: number;
  /** How much the deltas must rise over the recent low to count as a new swipe. */
  rise: number;
}

/** A rise must also be this many px in absolute terms — momentum tails jitter by ±1–2px. */
const MIN_RISE_DELTA = 4;
/** Deltas must fall below this share of the gesture's peak before a rise can count. */
const DECAY_TO_ARM = 0.7;
/** Never start two gestures closer than this (ms), e.g. during a swipe's own ramp-up. */
const MIN_INTERVAL_MS = 180;

export class WheelGestureDetector {
  private readonly getOptions: () => WheelGestureOptions;
  private lastAt = -Infinity;
  private lastStartAt = -Infinity;
  private lastSign = 0;
  private peak = 0;
  private low = Infinity;
  private prevAbs = 0;
  private armed = false;

  constructor(getOptions: () => WheelGestureOptions) {
    this.getOptions = getOptions;
  }

  /** Feed every wheel event; returns true when it starts a new gesture. */
  isNewGesture(deltaY: number, now: number): boolean {
    const abs = Math.abs(deltaY);
    const sign = Math.sign(deltaY);
    const { gapMs, rise } = this.getOptions();

    const paused = now - this.lastAt > gapMs;
    const flipped = sign !== 0 && this.lastSign !== 0 && sign !== this.lastSign;
    this.lastAt = now;
    if (sign !== 0) this.lastSign = sign;

    if (paused || flipped) return this.start(abs, now);

    // Smooth over the last two events so single-event jitter can't fake a rise.
    const smoothed = (abs + this.prevAbs) / 2;
    this.prevAbs = abs;

    this.peak = Math.max(this.peak, smoothed);
    if (!this.armed && smoothed < this.peak * DECAY_TO_ARM) this.armed = true;
    if (!this.armed) return false;

    this.low = Math.min(this.low, smoothed);
    const rising = smoothed > this.low * rise && smoothed - this.low >= MIN_RISE_DELTA;
    if (rising && now - this.lastStartAt >= MIN_INTERVAL_MS) return this.start(abs, now);
    return false;
  }

  private start(abs: number, now: number): true {
    this.lastStartAt = now;
    this.peak = abs;
    this.prevAbs = abs;
    this.low = Infinity;
    this.armed = false;
    return true;
  }
}
