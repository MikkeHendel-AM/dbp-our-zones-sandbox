import type { TuningKey } from "@/lib/our-zones/config";

export interface TuningControl {
  key: TuningKey;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
  /** Render as an on/off switch (value 0/1) instead of a slider. */
  toggle?: boolean;
}

export interface TuningGroup {
  title: string;
  controls: readonly TuningControl[];
}

/** Slider ranges for the sandbox tuning panel. */
export const TUNING_GROUPS: readonly TuningGroup[] = [
  {
    title: "Step mode (carousel)",
    controls: [
      { key: "stepMode", label: "One step per gesture", min: 0, max: 1, step: 1, toggle: true },
      { key: "stepLock", label: "Lock while moving", min: 0, max: 1, step: 1, toggle: true },
      { key: "stepDuration", label: "Step duration", min: 0.2, max: 2, step: 0.05, unit: "s" },
      { key: "gestureGapMs", label: "Gesture gap", min: 40, max: 600, step: 10, unit: "ms" },
      { key: "reSwipeRise", label: "Re-swipe sensitivity", min: 1.1, max: 4, step: 0.1, unit: "×" },
      { key: "touchStepThreshold", label: "Swipe threshold", min: 4, max: 120, step: 2, unit: "px" },
    ],
  },
  {
    title: "Scroll length",
    controls: [
      { key: "zoneStep", label: "Zone step", min: 0.2, max: 2, step: 0.05, unit: "vh" },
      { key: "holdLength", label: "Hold per zone", min: 0, max: 1, step: 0.05, unit: "vh" },
      { key: "outroLength", label: "Outro", min: 0, max: 1.5, step: 0.05, unit: "vh" },
    ],
  },
  {
    title: "Image transition",
    controls: [
      { key: "transitionBlur", label: "Peak blur", min: 0, max: 30, step: 0.5, unit: "px" },
    ],
  },
  {
    title: "Enter animation",
    controls: [
      { key: "enterScale", label: "Start scale", min: 0.5, max: 1, step: 0.01 },
      { key: "enterRadius", label: "Start radius", min: 0, max: 48, step: 1, unit: "px" },
      { key: "enterClipTop", label: "Clip top", min: 0, max: 40, step: 0.1, unit: "%" },
      { key: "enterClipBottom", label: "Clip bottom", min: 0, max: 40, step: 0.1, unit: "%" },
      { key: "enterStartXFraction", label: "Start X (< lg)", min: 0, max: 1, step: 0.05 },
    ],
  },
  {
    title: "Free-scroll snapping (step mode off)",
    controls: [
      { key: "settleIdleMs", label: "Idle before snap", min: 0, max: 1000, step: 10, unit: "ms" },
      { key: "snapDuration", label: "Snap duration", min: 0.1, max: 2, step: 0.05, unit: "s" },
      { key: "snapBiasMin", label: "Bias (slow)", min: 0, max: 0.5, step: 0.01 },
      { key: "snapBiasMax", label: "Bias (fast)", min: 0, max: 0.5, step: 0.01 },
      { key: "snapVelocityRef", label: "Fast velocity", min: 200, max: 5000, step: 100, unit: "px/s" },
      { key: "touchSettleVelocity", label: "Touch settle vel.", min: 0, max: 2000, step: 50, unit: "px/s" },
    ],
  },
  {
    title: "Scrolling",
    controls: [
      { key: "jumpDuration", label: "Jump duration", min: 0.2, max: 3, step: 0.1, unit: "s" },
      { key: "lenisDuration", label: "Lenis duration", min: 0.3, max: 3, step: 0.1, unit: "s" },
    ],
  },
];

