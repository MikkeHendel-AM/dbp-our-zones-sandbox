# Den Blå Planet — our-zones sandbox

An isolated, interactive sandbox of the **"Zoner i Den Blå Planet"** module from
[new.denblaaplanet.dk](https://new.denblaaplanet.dk/), used to iterate on its scroll
behaviour before it goes back into the WordPress theme.

The main change versus live is **step mode**: the module behaves like a carousel.
One swipe / scroll gesture moves exactly one zone, the move animates straight to
its landing, and you have to swipe again to go to the next zone — a single swipe
can never skip a zone.

🔗 **Live sandbox: https://dbp-our-zones-sandbox.vercel.app** (redeploys automatically on every push to `main`)

➡️ **Developers integrating this into the theme: read [HANDOFF.md](./HANDOFF.md).**

## Run it locally

```bash
npm install
npm run dev
```

Open http://localhost:3000 and scroll down. A **tuning panel** (bottom right) lets you
change every timing/animation value live; values persist per browser, and
**Copy changes** gives a snippet to paste into `lib/our-zones/config.ts`.

## Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FMikkeHendel-AM%2Fdbp-our-zones-sandbox)

Or: fork this repo → in Vercel choose **Add New → Project → Import** your fork.
It's a standard Next.js app — no environment variables or settings needed.

## What's where

```
lib/our-zones/            ← framework-free module — this is what goes into the theme
  config.ts               TUNING: every timing/animation value, named and commented
  ourZonesController.ts   the module (port of the live <our-zones-module> + changes)
  stepNavigator.ts        step mode: one zone per gesture, entry landing, keyboard
  wheelGesture.ts         splits trackpad/mouse wheel input into gestures
  lenisBridge.ts          hooks the site's Lenis instance (virtualScroll)
  element.ts              <our-zones-module> custom element for the theme
  our-zones.css           direction-aware description motion

components/sandbox/       ← React-only sandbox UI (not needed in the theme)
  OurZones.tsx            markup — 1:1 with the live module template
  TuningPanel.tsx         live tuning panel
  content.ts              zone texts/images (from the live site)
  dbp-theme.css           subset of the live theme CSS (fonts, grid, type styles)

public/zones, public/fonts  images and Graublau Sans copied from the live theme
```

## Stack

Next.js 16 · React 19 · Tailwind CSS 4 · GSAP ScrollTrigger · Lenis — matching the
live theme's GSAP + Lenis setup.

## Assets

Zone photography and the Graublau Sans font files belong to Den Blå Planet and the
font's foundry respectively. They are included only so the sandbox renders like the
live site; don't reuse them elsewhere without checking the licences.
