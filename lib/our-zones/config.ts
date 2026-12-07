/**
 * Tuning for the our-zones module. Framework-free — used by both the WordPress
 * custom element (element.ts) and the Next.js sandbox.
 *
 * Values marked "live" are the constants from the current theme bundle
 * (dist/main.js); everything under "Step mode" is new.
 */

export const TUNING = {
  /* ── Step mode (carousel) — NEW, not on live ──────────────────── */
  /** 1 = each wheel/swipe gesture moves exactly one zone; 0 = live free-scroll + snap. */
  stepMode: 1,
  /** 1 = ignore all input until the current step has landed (no way to skip a zone). */
  stepLock: 1,
  /** Duration (s) of one step animation. */
  stepDuration: 0.7,
  /** Wheel silence (ms) that ends a gesture (mouse-wheel flicks). */
  gestureGapMs: 100,
  /** A new trackpad swipe during momentum is detected when deltas rise by this factor. */
  reSwipeRise: 1.1,
  /** Finger travel (px) needed before a touch swipe triggers a step. */
  touchStepThreshold: 24,

  /* ── Scroll length (live) ──────────────────────────────────────── */
  /** Pinned scroll distance per zone change, in viewport heights. */
  zoneStep: 0.65,
  /** Part of each step where the zone "holds" before transitioning (vh). */
  holdLength: 0,
  /** Scroll distance (vh) after the last zone over which the colour marker drains. */
  outroLength: 0.5,

  /* ── Image transition (live) ───────────────────────────────────── */
  /** Peak blur (px) mid-transition between two images. */
  transitionBlur: 10,

  /* ── Enter animation (live) ────────────────────────────────────── */
  enterScale: 0.86,
  enterRadius: 16,
  enterClipTop: 11.4,
  enterClipBottom: 23.1,
  /** Fallback horizontal start offset (fraction of width) below lg. */
  enterStartXFraction: 0.5,

  /* ── Free-scroll snapping (live; only used when stepMode = 0) ─── */
  settleIdleMs: 60,
  snapDuration: 0.5,
  snapBiasMin: 0.08,
  snapBiasMax: 0.45,
  snapVelocityRef: 1800,
  touchSettleVelocity: 400,

  /* ── Click-to-jump on zone names (live) ────────────────────────── */
  jumpDuration: 1.2,

  /* ── Lenis smooth scroll (live: site-wide init) ───────────────── */
  lenisDuration: 1.1,
} as const;

export type TuningKey = keyof typeof TUNING;
export type Tuning = Readonly<Record<TuningKey, number>>;

/** Keys that change the pinned scroll length and need a ScrollTrigger refresh. */
export const GEOMETRY_KEYS: readonly TuningKey[] = ["zoneStep", "holdLength", "outroLength"];
