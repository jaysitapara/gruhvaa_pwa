"use client";

/**
 * Tracks how the user is moving through the app so screens animate like iOS:
 *  - "forward": drilling in (push) → new screen slides in from the right
 *  - "back":    browser/back button or edge swipe (pop) → slides in from the left
 *  - "tab":     switching bottom tabs → quick cross-fade
 *  - "arch":    doorway transition is covering the screen → no extra motion
 */
export type NavDirection = "forward" | "back" | "tab" | "arch" | "none";

let direction: NavDirection = "none";
let installed = false;

export function setNavDirection(d: NavDirection) {
  direction = d;
}

/** Read once by the screen template when it mounts, then reset. */
export function consumeNavDirection(): NavDirection {
  const d = direction;
  direction = "forward";
  return d;
}

export function installNavDirectionTracking() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("popstate", () => setNavDirection("back"));
  document.addEventListener(
    "click",
    (e) => {
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (!link || e.defaultPrevented) return;
      if (link.closest("[data-nav='tab']")) setNavDirection("tab");
      else if (link.getAttribute("data-transition") === "arch") setNavDirection("arch");
      else setNavDirection("forward");
    },
    true,
  );
}
