import { TUNING } from "./config";
import { OurZonesController } from "./ourZonesController";

/**
 * Drop-in replacement for the theme's `<our-zones-module>` custom element.
 * Same markup and data-attribute contract as the live template — only the
 * behaviour changes. Requires the site's Lenis instance to be connected via
 * `connectLenis()` (see HANDOFF.md); without it step mode stays off and the
 * module falls back to the live free-scroll behaviour.
 */
export class OurZonesModule extends HTMLElement {
  private controller: OurZonesController | null = null;

  connectedCallback(): void {
    // Same guard as live: do nothing unless the expected markup is present.
    if (!this.querySelector("[data-stage]") || !this.querySelector("[data-images]")) return;
    this.controller = new OurZonesController(this, TUNING);
    this.controller.init();
  }

  disconnectedCallback(): void {
    this.controller?.destroy();
    this.controller = null;
  }
}

export function defineOurZonesModule(tagName = "our-zones-module"): void {
  if (!customElements.get(tagName)) customElements.define(tagName, OurZonesModule);
}
