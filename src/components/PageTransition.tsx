"use client";

import { ViewTransition, type ReactNode } from "react";

/**
 * Animates every in-app navigation with the browser's View Transitions API.
 * The kind of move picks the animation: links tagged "nav-forward" slide in
 * from the right, "nav-back" slides back, "tab" fades between tabs, and any
 * other navigation gets a short fade. Browsers without support just swap.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      update={{ "nav-forward": "nav-forward", "nav-back": "nav-back", tab: "tab-switch", default: "page-fade" }}
      default="none"
    >
      <div className="flex-1 flex flex-col">{children}</div>
    </ViewTransition>
  );
}
