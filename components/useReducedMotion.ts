import { useSyncExternalStore } from "react";
import { REDUCED_MOTION_QUERY } from "../lib/motion";

function subscribe(onChange: () => void) {
  const query = matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// True while the browser asks for reduced motion; false during server render.
export function useReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
}
