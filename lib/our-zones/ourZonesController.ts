import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { getLenis } from "./lenisBridge";
import type { Tuning } from "./config";
import { StepNavigator } from "./stepNavigator";

/**
 * De-minified port of the live `<our-zones-module>` custom element
 * (new.denblaaplanet.dk, theme dist/main.js). Kept as a plain DOM class with the
 * same data-attribute contract so changes port straight back to the WP theme.
 *
 * Scroll model: the stage pins for (count-1) * zoneStep viewport heights.
 * Progress → "position" in zones; images slide vertically with a blur peak
 * mid-transition, the active name/description swaps at the halfway point, and
 * the coloured marker drains during each transition.
 */

interface Located {
  zone: number;
  holding: boolean;
  transProg: number;
}

const reducedMotion = (): MediaQueryList =>
  window.matchMedia("(prefers-reduced-motion: reduce)");

/** Matches the descriptions' `translate-y-4` resting offset. */
const DESC_OFFSET_PX = 16;

const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;
const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

export class OurZonesController {
  private readonly root: HTMLElement;
  private cfg: Tuning;
  private refreshFrame = 0;
  private readonly stage: HTMLElement;
  private readonly frame: HTMLElement | null;
  private readonly images: HTMLElement;
  private readonly slides: HTMLElement[];
  private readonly names: HTMLElement[];
  private readonly descs: HTMLElement[];
  private readonly jumps: HTMLElement[];
  private readonly marker: HTMLElement | null;
  private readonly fill: HTMLElement | null;
  private readonly count: number;
  private readonly motion: MediaQueryList;

  private active = -1;
  private enterP = 0;
  private outP = 0;
  private peakVel = 0;
  private lastDir = 1;
  private startX = 0;
  private snapping = false;
  private touching = false;
  private touchScroll = false;
  private slidesStacked = false;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private safetyTimer: ReturnType<typeof setTimeout> | null = null;
  private io: IntersectionObserver | null = null;
  private st: ScrollTrigger | null = null;
  private enterSt: ScrollTrigger | null = null;
  private outSt: ScrollTrigger | null = null;
  private steps: StepNavigator | null = null;

  constructor(root: HTMLElement, cfg: Tuning) {
    gsap.registerPlugin(ScrollTrigger);
    this.root = root;
    this.cfg = cfg;
    this.motion = reducedMotion();

    const q = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel);
    const qa = (sel: string) => [...root.querySelectorAll<HTMLElement>(sel)];

    const stage = q("[data-stage]");
    const images = q("[data-images]");
    if (!stage || !images) throw new Error("our-zones: missing [data-stage] or [data-images]");

    this.stage = stage;
    this.images = images;
    this.frame = q("[data-frame]");
    this.slides = [...images.children] as HTMLElement[];
    this.names = qa("[data-zone-name]");
    this.descs = qa("[data-zone-desc]");
    this.jumps = qa("[data-zone-jump]");
    this.marker = q("[data-marker]");
    this.fill = q("[data-fill]");
    this.count = this.names.length;
  }

  /* ── Lifecycle ─────────────────────────────────────────────────── */

  init(): void {
    if (this.count < 2) return;

    this.preloadImages();
    this.measure();
    this.render(0);

    // 1. Frame grows from an inset card to full-bleed as the module enters.
    this.enterSt = ScrollTrigger.create({
      trigger: this.root,
      start: "top bottom",
      end: "top top",
      invalidateOnRefresh: true,
      onRefresh: (self) => {
        this.measure();
        this.enterP = self.progress;
        this.applyFrame();
      },
      onUpdate: (self) => {
        this.enterP = self.progress;
        this.applyFrame();
      },
    });

    // 2. Pinned zone scrubbing.
    this.st = ScrollTrigger.create({
      trigger: this.stage,
      start: "top top",
      end: () => `+=${window.innerHeight * this.units()}`,
      pin: true,
      pinSpacing: true,
      invalidateOnRefresh: true,
      onRefresh: () => this.placeMarker(),
      onUpdate: (self) => {
        this.lastDir = self.direction || this.lastDir;
        const vel = Math.abs(self.getVelocity());
        if (!this.snapping) this.peakVel = Math.max(this.peakVel, vel);
        this.render(self.progress);
        if (this.touchScroll && !this.touching && vel < this.cfg.touchSettleVelocity) {
          this.settle();
        }
        this.scheduleSettle();
      },
    });

    // 3. Outro: drains the last zone's marker after the pin releases.
    this.outSt = ScrollTrigger.create({
      trigger: this.stage,
      start: () => this.st!.end,
      end: () => this.st!.end + window.innerHeight * this.cfg.outroLength,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        this.outP = self.progress;
        this.render(this.st!.progress);
      },
    });

    this.enterP = this.enterSt.progress;
    this.applyFrame();

    // 4. Sandbox step mode: one zone per gesture (toggled via TUNING.stepMode).
    this.steps = new StepNavigator({
      count: this.count,
      getRange: () => (this.st ? { start: this.st.start, end: this.st.end } : null),
      getTuning: () => this.cfg,
    });

    this.motion.addEventListener("change", this.onMotionChange);
    this.root.addEventListener("click", this.onJump);
    window.addEventListener("touchstart", this.onTouchStart, { passive: true });
    window.addEventListener("touchend", this.onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", this.onTouchEnd, { passive: true });
    window.addEventListener("wheel", this.onWheel, { passive: true });
  }

  /**
   * Swap in new tuning values (sandbox panel). Geometry changes re-measure the
   * pin, throttled to one ScrollTrigger refresh per frame while dragging.
   */
  setTuning(next: Tuning, geometryChanged: boolean): void {
    this.cfg = next;
    if (geometryChanged) {
      cancelAnimationFrame(this.refreshFrame);
      this.refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());
      return;
    }
    this.measure();
    this.applyFrame();
    this.render(this.st?.progress ?? 0);
  }

  destroy(): void {
    cancelAnimationFrame(this.refreshFrame);
    this.steps?.destroy();
    this.motion.removeEventListener("change", this.onMotionChange);
    this.root.removeEventListener("click", this.onJump);
    window.removeEventListener("touchstart", this.onTouchStart);
    window.removeEventListener("touchend", this.onTouchEnd);
    window.removeEventListener("touchcancel", this.onTouchEnd);
    window.removeEventListener("wheel", this.onWheel);
    this.st?.kill();
    this.enterSt?.kill();
    this.outSt?.kill();
    this.io?.disconnect();
    if (this.idleTimer) clearTimeout(this.idleTimer);
    if (this.safetyTimer) clearTimeout(this.safetyTimer);
  }

  /* ── Event handlers ────────────────────────────────────────────── */

  private onMotionChange = (): void => this.render(this.st?.progress ?? 0);

  private onJump = (e: Event): void => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-zone-jump]");
    const index = btn ? this.jumps.indexOf(btn) : -1;
    if (index > -1) this.jumpTo(index);
  };

  private onTouchStart = (): void => {
    this.touching = true;
    this.touchScroll = true;
    if (this.idleTimer) clearTimeout(this.idleTimer);
  };

  private onTouchEnd = (): void => {
    this.touching = false;
    this.scheduleSettle();
  };

  private onWheel = (): void => {
    this.touchScroll = false;
  };

  /** Images ship lazy; flip all to eager once the module is a viewport away. */
  private preloadImages(): void {
    const imgs = [...this.images.querySelectorAll("img")];
    this.io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        imgs.forEach((img) => (img.loading = "eager"));
        this.io?.disconnect();
      },
      { rootMargin: "100% 0px" },
    );
    this.io.observe(this.root);
  }

  /* ── Geometry ──────────────────────────────────────────────────── */

  private get step(): number {
    return this.cfg.holdLength + this.cfg.zoneStep;
  }

  /** Total pinned length in viewport heights. */
  private units(): number {
    return (this.count - 1) * this.step;
  }

  private locate(progress: number): Located {
    const last = this.count - 1;
    const pos = Math.min(1, Math.max(0, progress)) * this.units();
    if (pos >= last * this.step) return { zone: last, holding: true, transProg: 0 };

    const zone = Math.floor(pos / this.step);
    const within = pos - zone * this.step;
    const holding = within <= this.cfg.holdLength;
    return {
      zone,
      holding,
      transProg: holding ? 0 : (within - this.cfg.holdLength) / this.cfg.zoneStep,
    };
  }

  /** Horizontal start of the enter animation: aligns to the zone list on lg+. */
  private measure(): void {
    const listCol = this.marker?.parentElement;
    const stageRect = this.stage.getBoundingClientRect();
    const isLg = window.matchMedia("(min-width: 1024px)").matches;
    this.startX =
      isLg && listCol
        ? listCol.getBoundingClientRect().left - stageRect.left
        : stageRect.width * this.cfg.enterStartXFraction;
  }

  /* ── Rendering ─────────────────────────────────────────────────── */

  private render(progress: number): void {
    const { zone, transProg } = this.locate(progress);
    this.renderImages(zone + transProg, transProg);
    this.setActive(transProg < 0.5 ? zone : zone + 1);

    if (!this.fill) return;
    // Mirror the marker when travelling up, so both directions feel the same:
    // the current zone's colour drains towards the next zone, which appears full.
    const up = this.lastDir < 0;
    const fillScale =
      zone === this.count - 1
        ? 1 - this.outP
        : up
          ? transProg >= 0.5 ? 2 * transProg - 1 : 1
          : transProg < 0.5 ? 1 - 2 * transProg : 1;
    this.fill.style.transform = `scaleY(${fillScale.toFixed(3)})`;
    this.fill.style.transformOrigin = up ? "top" : "bottom";
  }

  private renderImages(position: number, transProg: number): void {
    if (this.motion.matches) {
      // Reduced motion: stack and crossfade instead of sliding.
      this.slidesStacked = true;
      this.images.style.transform = "";
      this.images.style.filter = "";
      this.slides.forEach((slide, i) => {
        slide.style.transform = "none";
        slide.style.opacity =
          i === 0 ? "" : Math.min(1, Math.max(0, position - (i - 1))).toFixed(3);
      });
      return;
    }

    if (this.slidesStacked) {
      this.slides.forEach((slide, i) => {
        slide.style.transform = `translateY(${i * 100}%)`;
        slide.style.opacity = "";
      });
      this.slidesStacked = false;
    }

    this.images.style.transform = `translate3d(0, ${-position * 100}%, 0)`;
    const blur = this.cfg.transitionBlur * Math.sin(transProg * Math.PI);
    this.images.style.filter = blur > 0.1 ? `blur(${blur.toFixed(2)}px)` : "";
  }

  private applyFrame(): void {
    if (!this.frame) return;
    const remaining = 1 - this.enterP;
    this.frame.style.opacity = this.enterP.toFixed(3);

    if (remaining < 5e-4 || this.motion.matches) {
      this.frame.style.transform = "";
      this.frame.style.clipPath = "";
      return;
    }

    const { enterScale, enterClipTop, enterClipBottom, enterRadius } = this.cfg;
    const scale = 1 - remaining * (1 - enterScale);
    this.frame.style.transform = `translate3d(${(remaining * this.startX).toFixed(1)}px, 0, 0) scale(${scale.toFixed(4)})`;
    this.frame.style.clipPath = `inset(${(remaining * enterClipTop).toFixed(2)}% 0 ${(remaining * enterClipBottom).toFixed(2)}% 0 round ${(remaining * enterRadius).toFixed(2)}px)`;
  }

  private setActive(index: number): void {
    if (index === this.active) return;
    const up = this.active !== -1 && index < this.active;
    this.active = index;
    this.prepareIncomingDesc(index, up);
    const flag = (i: number) => (i === index ? "true" : "false");
    this.names.forEach((el, i) => (el.dataset.active = flag(i)));
    this.descs.forEach((el, i) => (el.dataset.active = flag(i)));
    if (this.fill) {
      this.fill.style.backgroundColor = `var(--color-zone-${this.names[index].dataset.color}, #fff)`;
    }
    this.placeMarker();
  }

  /**
   * Text follows the direction of travel: going down it rises in from below and
   * leaves downward (live behaviour); going up it's mirrored. The root's
   * data-zones-dir drives where outgoing text goes (see dbp-theme.css); the
   * incoming text is snapped to the matching side before it animates in.
   */
  private prepareIncomingDesc(index: number, up: boolean): void {
    this.root.dataset.zonesDir = up ? "up" : "down";
    const incoming = this.descs[index];
    if (!incoming) return;
    incoming.style.transition = "none";
    incoming.style.translate = `0 ${up ? -DESC_OFFSET_PX : DESC_OFFSET_PX}px`;
    void incoming.offsetHeight; // commit the start position before animating
    incoming.style.transition = "";
    incoming.style.translate = "";
  }

  private placeMarker(): void {
    const el = this.names[this.active];
    if (!el || !this.marker) return;
    this.marker.style.transform = `translate3d(0, ${el.offsetTop}px, 0)`;
    this.marker.style.height = `${el.offsetHeight}px`;
  }

  /* ── Snapping ──────────────────────────────────────────────────── */

  private get stepModeActive(): boolean {
    return this.steps?.enabled ?? false;
  }

  private scheduleSettle(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    if (this.stepModeActive) return;
    this.idleTimer = setTimeout(() => this.settle(), this.cfg.settleIdleMs);
  }

  /** Snap to the nearest zone, biased in the scroll direction by scroll speed. */
  private settle(): void {
    if (this.snapping || this.touching || !this.st || this.stepModeActive) return;
    const { start, end } = this.st;
    if (!(end > start)) return;

    const speed = Math.min(1, this.peakVel / this.cfg.snapVelocityRef);
    this.peakVel = 0;

    const lenis = getLenis();
    const current = lenis ? lenis.scroll : window.scrollY;
    const progress = (current - start) / (end - start);
    if (progress <= 0.001 || progress >= 0.999) return;

    const { zone, holding, transProg } = this.locate(progress);
    if (holding) return;

    const { snapBiasMin, snapBiasMax, holdLength, snapDuration } = this.cfg;
    const bias = this.lastDir * (snapBiasMin + (snapBiasMax - snapBiasMin) * speed);
    const targetUnits =
      transProg + bias >= 0.5 ? (zone + 1) * this.step : zone * this.step + holdLength;
    const target = start + (targetUnits / this.units()) * (end - start);
    if (Math.abs(target - current) < 2) return;

    this.snapping = true;
    const done = () => (this.snapping = false);
    if (this.touchScroll) this.stopMomentum();

    if (lenis) {
      lenis.scrollTo(target, {
        duration: snapDuration,
        easing: easeOutCubic,
        lock: false,
        onComplete: done,
      });
    } else {
      window.scrollTo({ top: target, behavior: "smooth" });
    }
    if (this.safetyTimer) clearTimeout(this.safetyTimer);
    this.safetyTimer = setTimeout(done, 660);
  }

  /** Kill native touch momentum so it doesn't fight the snap. */
  private stopMomentum(): void {
    const html = document.documentElement;
    html.style.overflow = "hidden";
    requestAnimationFrame(() => (html.style.overflow = ""));
  }

  private jumpTo(index: number): void {
    if (!this.st) return;
    const { start, end } = this.st;
    if (!(end > start)) return;

    const offset = index < this.count - 1 ? this.cfg.holdLength / 2 : 0;
    const targetUnits = index * this.step + offset;
    const target = Math.ceil(start + (targetUnits / this.units()) * (end - start));
    const immediate = this.motion.matches;

    this.steps?.syncIndex(index);
    this.snapping = true;
    if (this.idleTimer) clearTimeout(this.idleTimer);
    const done = () => {
      this.snapping = false;
      this.peakVel = 0;
    };

    const lenis = getLenis();
    if (lenis) {
      lenis.scrollTo(target, {
        duration: this.cfg.jumpDuration,
        immediate,
        easing: easeInOutCubic,
        onComplete: done,
      });
    } else {
      window.scrollTo({ top: target, behavior: immediate ? "instant" : "smooth" });
    }
    if (this.safetyTimer) clearTimeout(this.safetyTimer);
    this.safetyTimer = setTimeout(done, (immediate ? 0 : this.cfg.jumpDuration * 1000) + 160);
  }
}
