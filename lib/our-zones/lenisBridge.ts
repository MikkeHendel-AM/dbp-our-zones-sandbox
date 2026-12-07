import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * Bridge between the module and the site's single Lenis instance.
 *
 * - WordPress theme: keep your existing Lenis init and call `connectLenis(lenis)`
 *   right after creating it (see HANDOFF.md).
 * - Sandbox: `startSmoothScroll()` creates Lenis exactly like the live theme does
 *   (GSAP ticker + ScrollTrigger.update) and connects it.
 */
let instance: Lenis | null = null;

export interface VirtualScrollData {
  deltaX: number;
  deltaY: number;
  event: WheelEvent | TouchEvent;
}

/** Return false to swallow the event (Lenis then does nothing with it). */
export type VirtualScrollHandler = (data: VirtualScrollData) => boolean;

const virtualScrollHandlers = new Set<VirtualScrollHandler>();

/** Intercept wheel/touch input before Lenis scrolls. Works before Lenis starts. */
export function addVirtualScrollHandler(handler: VirtualScrollHandler): () => void {
  virtualScrollHandlers.add(handler);
  return () => virtualScrollHandlers.delete(handler);
}

function runVirtualScrollHandlers(data: VirtualScrollData): boolean {
  for (const handler of virtualScrollHandlers) {
    if (handler(data) === false) return false;
  }
  return true;
}

export function getLenis(): Lenis | null {
  return instance;
}

/** Live-update the wheel smoothing duration (sandbox tuning panel). */
export function setLenisDuration(duration: number): void {
  if (instance) instance.options.duration = duration;
}

/**
 * Hand the module an existing Lenis instance. Installs the virtualScroll hook
 * step mode needs to intercept wheel/touch input before Lenis scrolls.
 */
export function connectLenis(lenis: Lenis): void {
  instance = lenis;
  lenis.options.virtualScroll = runVirtualScrollHandlers;
}

export function startSmoothScroll(duration: number): () => void {
  if (instance) return () => {};
  gsap.registerPlugin(ScrollTrigger);

  const lenis = new Lenis({
    duration,
    easing: (t) => Math.min(1, 1.001 - 2 ** (-10 * t)),
  });
  const tick = (time: number) => lenis.raf(time * 1000);

  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  connectLenis(lenis);

  return () => {
    gsap.ticker.remove(tick);
    lenis.destroy();
    instance = null;
  };
}
