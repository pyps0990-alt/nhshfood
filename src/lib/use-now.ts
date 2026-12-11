"use client";

import { useSyncExternalStore } from "react";

// One shared clock, refreshed once a minute. On the server and during
// hydration it reads null, so prerendered pages never bake in a build-time
// "now" that disagrees with the browser.
let current: Date | null = null;

function read(): Date {
  const t = Date.now();
  if (!current || t - current.getTime() >= 30_000) current = new Date(t);
  return current;
}

function subscribe(onChange: () => void) {
  const iv = setInterval(onChange, 30_000);
  return () => clearInterval(iv);
}

export function useNow(): Date | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
