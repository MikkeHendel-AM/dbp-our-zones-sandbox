import type Lenis from "lenis";
import { addVirtualScrollHandler, getLenis, type VirtualScrollData } from "./lenisBridge";
import type { Tuning } from "./config";
import { WheelGestureDetector } from "./wheelGesture";

/**
 * Carousel-style stepping for the pinned zones (sandbox "step mode").
 *
 * While the scroll position is inside the pin range, wheel/touch input never
 * scrolls freely: the first input of a gesture animates straight to the next
 * zone, and the rest of that gesture (incl. trackpad momentum) is swallowed.
 * A wheel gesture ends after `gestureGapMs` of silence; a touch gesture ends
 * on touchend. At the first/last zone a *new* gesture scrolls out normally.
 * Scrolling into the range from outside lands exactly on the first/last zone.
 */

export interface StepRange {
  start: number;
  end: number;
}

interface StepNavigatorOptions {
  count: number;
  getRange: () => StepRange | null;
  getTuning: () => Tuning;
}

const EDGE_TOLERANCE = 2;
/** Extra time (ms) after a step's duration before the lock force-releases. */
const LAND_SAFETY_MS = 150;
const easeOutExpo = (t: number): number => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

const NEXT_KEYS = new Set(["ArrowDown", "PageDown"]);
const PREV_KEYS = new Set(["ArrowUp", "PageUp"]);

function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

function block(event: Event): false {
  if (event.cancelable) event.preventDefault();
  return false;
}

export class StepNavigator {
  private readonly opts: StepNavigatorOptions;
  private readonly removeHandler: () => void;
  private index = 0;
  private animating = false;
  private gestureConsumed = false;
  private readonly wheel: WheelGestureDetector;
  private touchAccum = 0;
  private lastScroll = 0;
  private landTimer: ReturnType<typeof setTimeout> | null = null;
  private destination = 0;

  constructor(opts: StepNavigatorOptions) {
    this.opts = opts;
    this.wheel = new WheelGestureDetector(() => {
      const cfg = this.opts.getTuning();
      return { gapMs: cfg.gestureGapMs, rise: cfg.reSwipeRise };
    });
    this.lastScroll = window.scrollY;
    this.removeHandler = addVirtualScrollHandler(this.onVirtualScroll);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("scroll", this.onNativeScroll, { passive: true });
  }

  destroy(): void {
    this.removeHandler();
    if (this.landTimer) clearTimeout(this.landTimer);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("scroll", this.onNativeScroll);
  }

  get enabled(): boolean {
    return this.opts.getTuning().stepMode >= 0.5 && getLenis() !== null;
  }

  /** True while a step is animating and "lock while moving" is on. */
  private get locked(): boolean {
    return this.animating && this.opts.getTuning().stepLock >= 0.5;
  }

  /* ── Geometry ──────────────────────────────────────────────────── */

  private get last(): number {
    return this.opts.count - 1;
  }

  private validRange(): StepRange | null {
    const range = this.opts.getRange();
    return range && range.end > range.start ? range : null;
  }

  private stepPx(range: StepRange): number {
    return (range.end - range.start) / this.last;
  }

  private indexAt(scroll: number, range: StepRange): number {
    const raw = Math.round((scroll - range.start) / this.stepPx(range));
    return Math.min(this.last, Math.max(0, raw));
  }

  private isInside(scroll: number, range: StepRange): boolean {
    return scroll >= range.start - EDGE_TOLERANCE && scroll <= range.end + EDGE_TOLERANCE;
  }

  /* ── Movement ──────────────────────────────────────────────────── */

  /**
   * Where the page is heading. While our own animation runs, Lenis reports the
   * in-between position as its target, which made momentum look like it was
   * still outside the module and let it hijack the landing.
   */
  private scrollTarget(lenis: Lenis): number {
    return this.animating ? this.destination : lenis.targetScroll;
  }

  /**
   * "step": snappy zone-to-zone move (stepDuration, expo out).
   * "glide": entering the module — uses Lenis's own wheel duration/easing so the
   * landing continues the scroll that's already in motion, without a speed jump.
   */
  private goTo(index: number, range: StepRange, motion: "step" | "glide" = "step"): void {
    const lenis = getLenis();
    if (!lenis) return;
    const glide = motion === "glide";
    const duration = glide
      ? (lenis.options.duration ?? this.opts.getTuning().lenisDuration)
      : this.opts.getTuning().stepDuration;
    const easing = glide ? (lenis.options.easing ?? easeOutExpo) : easeOutExpo;
    const landed = () => {
      this.animating = false;
      if (this.landTimer) clearTimeout(this.landTimer);
      this.landTimer = null;
    };

    this.index = index;
    this.destination = range.start + index * this.stepPx(range);
    this.animating = true;
    this.gestureConsumed = true;
    // Backup in case Lenis cancels the animation without calling onComplete —
    // otherwise "lock while moving" would never release.
    if (this.landTimer) clearTimeout(this.landTimer);
    this.landTimer = setTimeout(landed, duration * 1000 + LAND_SAFETY_MS);

    lenis.scrollTo(this.destination, {
      duration,
      easing,
      force: true,
      onComplete: landed,
    });
  }

  /** Kill native touch momentum (same trick the live module uses). */
  private stopMomentum(): void {
    const html = document.documentElement;
    html.style.overflow = "hidden";
    requestAnimationFrame(() => (html.style.overflow = ""));
  }

  /* ── Input ─────────────────────────────────────────────────────── */

  private onVirtualScroll = ({ deltaY, event }: VirtualScrollData): boolean => {
    if (!this.enabled) return true;
    const range = this.validRange();
    const lenis = getLenis();
    if (!range || !lenis) return true;

    // Let nested scrollers (e.g. the tuning panel) scroll on their own.
    if (event.target instanceof Element && event.target.closest("[data-lenis-prevent]")) return true;

    const type = event.type;
    if (type === "touchstart") {
      this.touchAccum = 0;
      // A touch that starts while a step is still moving is ignored entirely.
      this.gestureConsumed = this.locked;
      return true;
    }
    if (type === "touchend" || type === "touchcancel") {
      // Lenis treats touchend as a native scroll and would stop our step animation.
      // Swallow it for Lenis, but don't preventDefault (taps must still click).
      return !(this.animating || this.isInside(this.scrollTarget(lenis), range));
    }

    // A new swipe only counts once the previous step has landed (when locked),
    // so one swipe can never carry the carousel two zones.
    if (type === "wheel" && this.wheel.isNewGesture(deltaY, performance.now()) && !this.locked) {
      this.gestureConsumed = false;
    }
    if (deltaY === 0) return true;

    const current = this.scrollTarget(lenis);
    const dir = Math.sign(deltaY);

    // Entering the pin from above/below: glide onto the first/last zone.
    if (current < range.start - EDGE_TOLERANCE && current + deltaY >= range.start) {
      this.goTo(0, range, "glide");
      return block(event);
    }
    if (current > range.end + EDGE_TOLERANCE && current + deltaY <= range.end) {
      this.goTo(this.last, range, "glide");
      return block(event);
    }
    if (!this.isInside(current, range)) return true;

    if (this.gestureConsumed) return block(event);

    const from = this.animating ? this.index : this.indexAt(current, range);
    const next = from + dir;
    if (next < 0 || next > this.last) return true; // fresh gesture at an end: scroll out

    if (type === "touchmove") {
      this.touchAccum += deltaY;
      if (Math.abs(this.touchAccum) < this.opts.getTuning().touchStepThreshold) {
        return block(event);
      }
    }

    this.goTo(next, range);
    return block(event);
  };

  /** Touch momentum is native and can't be blocked — catch it crossing into the pin. */
  private onNativeScroll = (): void => {
    const prev = this.lastScroll;
    const now = window.scrollY;
    this.lastScroll = now;
    if (!this.enabled || this.animating) return;
    // Momentum moves a little per frame; bigger jumps are anchors/programmatic scrolls.
    if (Math.abs(now - prev) > window.innerHeight) return;
    const range = this.validRange();
    if (!range) return;

    if (prev < range.start - EDGE_TOLERANCE && now > range.start + EDGE_TOLERANCE) {
      this.stopMomentum();
      this.goTo(0, range, "glide");
    } else if (prev > range.end + EDGE_TOLERANCE && now < range.end - EDGE_TOLERANCE) {
      this.stopMomentum();
      this.goTo(this.last, range, "glide");
    }
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (!this.enabled || isEditable(event.target)) return;
    const isSpace = event.key === " ";
    const dir =
      NEXT_KEYS.has(event.key) || (isSpace && !event.shiftKey)
        ? 1
        : PREV_KEYS.has(event.key) || (isSpace && event.shiftKey)
          ? -1
          : 0;
    if (dir === 0) return;

    const range = this.validRange();
    const lenis = getLenis();
    if (!range || !lenis || !this.isInside(this.scrollTarget(lenis), range)) return;
    if (this.locked) {
      event.preventDefault();
      return;
    }

    const from = this.animating ? this.index : this.indexAt(this.scrollTarget(lenis), range);
    const next = from + dir;
    if (next < 0 || next > this.last) return;
    event.preventDefault();
    this.goTo(next, range);
  };

  /** Keep the step index in sync after programmatic jumps (zone-name clicks). */
  syncIndex(index: number): void {
    this.index = index;
  }
}
