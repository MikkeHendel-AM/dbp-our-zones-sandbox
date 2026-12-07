# Handoff: bringing the new our-zones behaviour into the theme

This repo contains a reworked version of the theme's `<our-zones-module>` (the
"Zoner i Den Blå Planet" section). **The markup does not change** — same template,
same `data-*` attributes. Only the JavaScript behaviour (plus one small CSS rule)
changes.

Everything you need is in [`lib/our-zones/`](./lib/our-zones). It has no React or
Next.js dependencies: TypeScript + GSAP ScrollTrigger + Lenis, the same stack the
theme already bundles. (Vite/esbuild compile the `.ts` files as-is; rename to `.js`
and strip the types if your build can't.)

## 1. What changes compared to live

| | Live today | New |
|---|---|---|
| Scrolling through zones | Free scroll, snaps to nearest zone after 60 ms idle | **Step mode:** each gesture moves exactly one zone, no idle wait |
| Fast swipe | Can fly past several zones | Can never skip — input is ignored until the step has landed |
| Trackpad momentum | Keeps scrolling | Swallowed; a *new* swipe is detected even while momentum is still running |
| Entering the module | Native scroll into the pin | Glides onto the first zone (from above) / last zone (from below) with Lenis' own easing — no speed jump |
| First / last zone | Scroll continues out | A new gesture scrolls out normally |
| Touch | Native scroll + snap | Swipe ≥ 24 px = one step; touch momentum can't overshoot into the pin |
| Keyboard | Native | ↑ ↓ PgUp PgDn Space step one zone while the module is pinned |
| Scrolling **up** | Same animations as down (text rises from below, marker pops in empty) | Mirrored: text enters from above, marker drains toward the next zone — up feels like down |

Unchanged from live: images, blur, enter animation (scale/clip/radius), click-to-jump
on zone names, reduced-motion crossfade, image preloading, outro marker drain.

Setting `stepMode: 0` in `config.ts` restores the live free-scroll + snap behaviour
(with the mirrored up-animations kept).

## 2. Integration steps

### a) Copy the module

Copy `lib/our-zones/` into the theme's JS source, e.g. `assets/js/our-zones/`.

### b) Connect the site's Lenis instance

Step mode intercepts wheel/touch input through Lenis' `virtualScroll` option
(Lenis ≥ 1.1). In the theme's existing smooth-scroll init — today:

```js
Sl = new Lenis({ duration: 1.1, easing: (e) => Math.min(1, 1.001 - 2 ** (-10 * e)) });
Sl.on("scroll", ScrollTrigger.update);
gsap.ticker.add((t) => Sl.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
```

add one line after creating it:

```js
import { connectLenis } from "./our-zones/lenisBridge";
connectLenis(Sl);
```

Don't use `startSmoothScroll()` from `lenisBridge.ts` in the theme — that's the
sandbox's copy of the init above. If Lenis is not running (e.g. pages without
`data-smooth-scroll`), step mode switches itself off and the module behaves like live.

### c) Replace the custom element

Remove the current `customElements.define("our-zones-module", …)` class and use:

```js
import { defineOurZonesModule } from "./our-zones/element";
defineOurZonesModule(); // registers <our-zones-module>
```

### d) Add the CSS rule

Add the contents of [`our-zones.css`](./lib/our-zones/our-zones.css) to the theme CSS.
It must be **unlayered** (or in a layer after Tailwind's utilities) so it wins over
`translate-y-4`.

### e) Tuning

All values live in [`config.ts`](./lib/our-zones/config.ts) — named, commented, and
grouped (live values vs. new step-mode values). The defaults are the values chosen in
the sandbox's tuning panel. To try different values, change them in the deployed
sandbox's panel and use **Copy changes**.

## 3. How it's put together

- **`ourZonesController.ts`** — de-minified port of the live class (same ScrollTriggers:
  enter, pin, outro). Additions: `setTuning()` (live-tuning), direction-aware marker and
  descriptions, and it creates a `StepNavigator`. The live snap logic (`settle`) is kept
  and only runs when step mode is off.
- **`stepNavigator.ts`** — while the scroll position is inside the pin range, it takes
  over input: the first event of a gesture calls `lenis.scrollTo(nextZone)`, the rest of
  the gesture is swallowed. Notable details:
  - it tracks its own destination, because during a programmatic `scrollTo` Lenis
    reports the in-between position as `targetScroll`;
  - it returns `false` for `touchend` while engaged — otherwise Lenis treats it as a
    native scroll and stops the running animation;
  - a safety timer always releases the lock shortly after a step should have landed.
- **`wheelGesture.ts`** — trackpads emit momentum for 1–2 s, so "wait for silence"
  alone feels dead. Momentum only decays, so a new swipe = deltas clearly rising again
  (smoothed to ignore ±1–2 px jitter), a pause (`gestureGapMs`) or a direction flip.
- **`lenisBridge.ts`** — one Lenis instance + a small registry of `virtualScroll`
  handlers.

## 4. QA checklist

Tested in the sandbox with simulated trackpad/mouse/touch input in desktop Chrome.
Please verify on real devices:

- [ ] Mac trackpad: slow swipes, hard flicks, swiping again while momentum still runs
- [ ] Mouse wheel: single notches and continuous spinning
- [ ] iOS Safari and Android Chrome: swipes, flicks, momentum into/out of the module
- [ ] Keyboard: arrows, Page Up/Down, Space / Shift+Space
- [ ] Clicking a zone name jumps to it; the next swipe continues from there
- [ ] Scrolling into the module from above and from below
- [ ] `prefers-reduced-motion`: crossfade, no stepping animation jank
- [ ] Resize / orientation change mid-module
- [ ] Other modules on the page that use Lenis or ScrollTrigger are unaffected

## 5. Out of scope

The theme also defines a similar `<our-zones-partial>` element with its own copy of
this logic. It has **not** been changed here; if it should get step mode too, it can
use the same `StepNavigator`.
