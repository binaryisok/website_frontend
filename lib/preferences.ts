// Display preferences: theme, text size and motion. They live in this
// browser's localStorage and apply as data attributes on <html>, which
// app/globals.css and styles/tokens.css read. The inline script in the root
// layout applies them before first paint; the settings page and
// components/PreferencesSync.tsx apply later changes.

export const STORAGE_KEY = "jee.display.v1";
/** Fired on window after the preferences on <html> change. */
export const PREFERENCES_EVENT = "jee:display";
export const LIGHT_QUERY = "(prefers-color-scheme: light)";

export const options = {
  theme: ["dark", "light", "system"],
  textSize: ["default", "large", "larger"],
  motion: ["system", "reduce"],
} as const;

export type Theme = (typeof options.theme)[number];
export type TextSize = (typeof options.textSize)[number];
export type Motion = (typeof options.motion)[number];
export type Preferences = { theme: Theme; textSize: TextSize; motion: Motion };

/** Dark is the product's default theme, so it stays the default here. */
export const DEFAULTS: Preferences = {
  theme: "dark",
  textSize: "default",
  motion: "system",
};

function pick<T extends string>(allowed: readonly T[], value: unknown): T {
  return allowed.includes(value as T) ? (value as T) : allowed[0];
}

/** Reads stored JSON; unknown keys are dropped and bad values fall back. */
export function parsePreferences(raw: string | null): Preferences {
  let value: unknown;
  try {
    value = raw === null ? null : JSON.parse(raw);
  } catch {
    value = null;
  }
  const v = (value && typeof value === "object" ? value : {}) as Record<
    string,
    unknown
  >;
  return {
    theme: pick(options.theme, v.theme),
    textSize: pick(options.textSize, v.textSize),
    motion: pick(options.motion, v.motion),
  };
}

export function loadPreferences(
  storage: Pick<Storage, "getItem">,
): Preferences {
  try {
    return parsePreferences(storage.getItem(STORAGE_KEY));
  } catch {
    return { ...DEFAULTS };
  }
}

/** False when storage is unavailable or full; the choice then lasts until reload. */
export function savePreferences(
  storage: Pick<Storage, "setItem">,
  preferences: Preferences,
): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    return true;
  } catch {
    return false;
  }
}

export function resolvedTheme(
  theme: Theme,
  prefersLight: boolean,
): "dark" | "light" {
  if (theme === "system") return prefersLight ? "light" : "dark";
  return theme;
}

/** The attributes <html> carries for a set of preferences. */
export function attributesFor(
  preferences: Preferences,
  prefersLight: boolean,
): { theme: "dark" | "light"; textSize?: TextSize; motion?: "reduce" } {
  return {
    theme: resolvedTheme(preferences.theme, prefersLight),
    ...(preferences.textSize !== "default" && {
      textSize: preferences.textSize,
    }),
    ...(preferences.motion === "reduce" && { motion: "reduce" as const }),
  };
}

export function applyPreferences(
  root: { dataset: DOMStringMap },
  preferences: Preferences,
  prefersLight: boolean,
) {
  const next = attributesFor(preferences, prefersLight);
  for (const key of ["theme", "textSize", "motion"] as const) {
    const value = next[key];
    if (value === undefined) delete root.dataset[key];
    else root.dataset[key] = value;
  }
}

// The same rules as loadPreferences and applyPreferences, written out as a
// plain script because it runs before any bundle loads. tests/preferences
// checks that both agree for every combination.
export const preferenceScript = `(function(){try{var p={};try{p=JSON.parse(localStorage.getItem(${JSON.stringify(
  STORAGE_KEY,
)}))||{}}catch(e){}var d=document.documentElement.dataset,o=${JSON.stringify(
  options,
)};function v(k){return o[k].indexOf(p[k])>=0?p[k]:o[k][0]}var t=v("theme");if(t==="system")t=matchMedia(${JSON.stringify(
  LIGHT_QUERY,
)}).matches?"light":"dark";d.theme=t;var s=v("textSize");if(s!=="default")d.textSize=s;if(v("motion")==="reduce")d.motion="reduce"}catch(e){}})();`;
