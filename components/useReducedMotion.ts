import { useSyncExternalStore } from "react";
import { REDUCED_MOTION_QUERY } from "../lib/motion";
import { PREFERENCES_EVENT } from "../lib/preferences";

function subscribe(onChange: () => void) {
  const query = matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  window.addEventListener(PREFERENCES_EVENT, onChange);
  return () => {
    query.removeEventListener("change", onChange);
    window.removeEventListener(PREFERENCES_EVENT, onChange);
  };
}

// True while the browser or the display settings ask for reduced motion;
// false during server render.
export function useReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () =>
      document.documentElement.dataset.motion === "reduce" ||
      matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
}
