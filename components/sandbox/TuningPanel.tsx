"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { TUNING, type Tuning } from "@/lib/our-zones/config";
import { getLenis } from "@/lib/our-zones/lenisBridge";
import { TUNING_GROUPS, type TuningControl } from "./tuningControls";
import { changedKeys, tuningStore } from "./tuningStore";

/**
 * Floating dev panel for live-tuning the our-zones module.
 * Values persist per browser; "Copy changes" gives a hand-off snippet for config.ts.
 */

const ACCENT = "#11b2e8";
const COPY_FEEDBACK_MS = 1600;

function decimals(step: number): number {
  return (step.toString().split(".")[1] ?? "").length;
}

function format(value: number, step: number): string {
  return value.toFixed(decimals(step));
}

function changesSnippet(value: Tuning): string {
  const keys = changedKeys(value);
  if (keys.length === 0) return "// our-zones: no changes from defaults";
  const lines = keys.map((key) => `  ${key}: ${value[key]}, // default: ${TUNING[key]}`);
  return ["// our-zones TUNING changes (lib/our-zones/config.ts)", ...lines].join("\n");
}

type CopyState = "idle" | "copied" | "failed";

export default function TuningPanel() {
  const tuning = useSyncExternalStore(tuningStore.subscribe, tuningStore.get, tuningStore.getServer);
  const [open, setOpen] = useState(true);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const changed = changedKeys(tuning);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(changesSnippet(tuning));
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
    setTimeout(() => setCopyState("idle"), COPY_FEEDBACK_MS);
  };

  const replay = () => {
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(0, { immediate: true });
    else window.scrollTo({ top: 0 });
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-4 bottom-4 z-50 rounded-full border border-white/15 bg-[#04102c]/85 px-4 py-2 text-[12px] text-white backdrop-blur-md"
        style={{ fontFamily: "ui-sans-serif, system-ui, sans-serif", letterSpacing: "normal" }}
      >
        Tuning{changed.length > 0 ? ` · ${changed.length} changed` : ""}
      </button>
    );
  }

  return (
    <aside
      aria-label="Tuning panel"
      data-lenis-prevent
      className="fixed right-4 bottom-4 z-50 flex max-h-[calc(100vh-32px)] w-[300px] flex-col overflow-hidden rounded-xl border border-white/15 bg-[#04102c]/85 text-[12px] leading-[1.3] text-white shadow-2xl backdrop-blur-md"
      style={{ fontFamily: "ui-sans-serif, system-ui, sans-serif", letterSpacing: "normal" }}
    >
      <header className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5">
        <div>
          <p className="font-semibold">Tuning · our-zones</p>
          <p className="text-white/50">
            {changed.length === 0 ? "Default values" : `${changed.length} changed from default`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Collapse panel"
          className="rounded-md px-2 py-1 text-white/60 hover:bg-white/10 hover:text-white"
        >
          —
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-3 pb-2">
        {TUNING_GROUPS.map((group) => (
          <fieldset key={group.title} className="mt-3">
            <legend className="mb-1.5 text-[10px] font-semibold tracking-[0.08em] text-white/45 uppercase">
              {group.title}
            </legend>
            {group.controls.map((control) =>
              control.toggle ? (
                <Toggle key={control.key} control={control} value={tuning[control.key]} />
              ) : (
                <Slider key={control.key} control={control} value={tuning[control.key]} />
              ),
            )}
          </fieldset>
        ))}
      </div>

      <footer className="grid grid-cols-[auto_auto_1fr] gap-1.5 border-t border-white/10 p-2">
        <PanelButton onClick={replay}>Replay</PanelButton>
        <PanelButton onClick={() => tuningStore.reset()} disabled={changed.length === 0}>
          Reset all
        </PanelButton>
        <PanelButton onClick={copy} disabled={changed.length === 0} primary>
          {copyState === "copied" ? "Copied" : copyState === "failed" ? "Copy failed" : "Copy changes"}
        </PanelButton>
      </footer>
    </aside>
  );
}

interface SliderProps {
  control: TuningControl;
  value: number;
}

function Slider({ control, value }: SliderProps) {
  const { key, label, min, max, step, unit } = control;
  const id = `tuning-${key}`;
  const isChanged = value !== TUNING[key];

  return (
    <div className="py-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className={isChanged ? "text-white" : "text-white/70"}>
          {label}
        </label>
        <span className="flex items-center gap-1.5 tabular-nums">
          {isChanged && (
            <button
              type="button"
              onClick={() => tuningStore.reset(key)}
              title={`Reset to default (${TUNING[key]})`}
              aria-label={`Reset ${label}`}
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: ACCENT }}
            />
          )}
          <span className={isChanged ? "text-white" : "text-white/60"}>
            {format(value, step)}
            {unit ? <span className="text-white/40"> {unit}</span> : null}
          </span>
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => tuningStore.set(key, Number(e.target.value))}
        className="mt-1 h-1 w-full cursor-pointer"
        style={{ accentColor: ACCENT }}
      />
    </div>
  );
}

function Toggle({ control, value }: SliderProps) {
  const { key, label } = control;
  const on = value >= 0.5;

  return (
    <div className="flex items-center justify-between gap-2 py-1.5">
      <span className="text-white">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => tuningStore.set(key, on ? 0 : 1)}
        className="relative h-5 w-9 shrink-0 rounded-full transition-colors"
        style={{ backgroundColor: on ? ACCENT : "rgba(255,255,255,0.2)" }}
      >
        <span
          className="absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform"
          style={{ transform: on ? "translateX(16px)" : "none" }}
        />
      </button>
    </div>
  );
}

interface PanelButtonProps {
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  children: ReactNode;
}

function PanelButton({ onClick, disabled, primary, children }: PanelButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-md px-3 py-1.5 font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
        primary ? "bg-[#11b2e8] text-[#04102c] hover:bg-[#3cc3f0]" : "bg-white/10 hover:bg-white/20"
      }`}
    >
      {children}
    </button>
  );
}
