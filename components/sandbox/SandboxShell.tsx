"use client";

import { useEffect, type ReactNode } from "react";
import "lenis/dist/lenis.css";
import "./dbp-theme.css";
import { startSmoothScroll } from "@/lib/our-zones/lenisBridge";
import { tuningStore } from "./tuningStore";

interface SandboxShellProps {
  children: ReactNode;
}

/** Wraps a sandboxed module with the live theme styles and Lenis smooth scroll. */
export default function SandboxShell({ children }: SandboxShellProps) {
  useEffect(() => startSmoothScroll(tuningStore.get().lenisDuration), []);

  return <div className="dbp-sandbox">{children}</div>;
}
