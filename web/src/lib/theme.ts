"use client";

import { useSyncExternalStore } from "react";

export type Theme = "day" | "night";

/** The page colour each theme lays under the 3D stage, so the scene melts into the page. */
export const FIELD: Record<Theme, string> = { day: "#bac6b5", night: "#141b17" };

/**
 * The head script sets these before paint; when Next re-renders the whole document on the client
 * (a notFound() during navigation, for one) the attributes are lost, so put them back.
 */
function restoreBoot() {
  const d = document.documentElement;
  try {
    if (!d.dataset.theme && localStorage.getItem("inkan-theme") === "night") d.dataset.theme = "night";
    if (!d.dataset.intro && sessionStorage.getItem("inkan-intro")) d.dataset.intro = "seen";
  } catch {}
}

export function currentTheme(): Theme {
  return typeof document !== "undefined" && document.documentElement.dataset.theme === "night" ? "night" : "day";
}

export function setTheme(t: Theme) {
  const d = document.documentElement;
  if (t === "night") d.dataset.theme = "night";
  else delete d.dataset.theme;
  try {
    localStorage.setItem("inkan-theme", t);
  } catch {}
  window.dispatchEvent(new CustomEvent("inkan-theme", { detail: t }));
}

function subscribe(cb: () => void) {
  restoreBoot();
  window.addEventListener("inkan-theme", cb);
  return () => window.removeEventListener("inkan-theme", cb);
}

/** The live theme; follows the toggle. "day" on the server and during hydration. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme, () => "day");
}
