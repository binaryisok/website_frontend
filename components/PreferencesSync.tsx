"use client";
import { useEffect } from "react";
import {
  LIGHT_QUERY,
  PREFERENCES_EVENT,
  STORAGE_KEY,
  applyPreferences,
  loadPreferences,
} from "../lib/preferences";

/**
 * Keeps <html> in step with the display preferences after first paint: when
 * the device switches between light and dark while the theme follows it, and
 * when another tab saves new preferences.
 */
export function PreferencesSync() {
  useEffect(() => {
    const light = matchMedia(LIGHT_QUERY);
    const sync = () => {
      applyPreferences(
        document.documentElement,
        loadPreferences(localStorage),
        light.matches,
      );
      window.dispatchEvent(new Event(PREFERENCES_EVENT));
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) sync();
    };
    light.addEventListener("change", sync);
    window.addEventListener("storage", onStorage);
    return () => {
      light.removeEventListener("change", sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return null;
}
