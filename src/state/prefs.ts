import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ThemePref = "system" | "light" | "dark";
export type LocalePref = "en" | "ru" | "kk";

interface Prefs {
  theme: ThemePref;
  locale: LocalePref;
  coordFormat: "decimal" | "dms";
  basemap: "osm" | "none";
  /** Geo Explorer side-panel layout (desktop). */
  panels: { leftW: number; rightW: number; leftCollapsed: boolean; rightCollapsed: boolean };
  setPanels: (p: Partial<Prefs["panels"]>) => void;
  setTheme: (t: ThemePref) => void;
  setLocale: (l: LocalePref) => void;
  setCoordFormat: (f: "decimal" | "dms") => void;
  setBasemap: (b: "osm" | "none") => void;
}

const initialLocale = (): LocalePref =>
  typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("ru") ? "ru" : "en";

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      theme: "system",
      locale: initialLocale(),
      coordFormat: "decimal",
      basemap: "osm",
      panels: { leftW: 300, rightW: 360, leftCollapsed: false, rightCollapsed: false },
      setPanels: (p) => set((s) => ({ panels: { ...s.panels, ...p } })),
      setTheme: (theme) => set({ theme }),
      setLocale: (locale) => set({ locale }),
      setCoordFormat: (coordFormat) => set({ coordFormat }),
      setBasemap: (basemap) => set({ basemap }),
    }),
    {
      name: "vais-geo-prefs",
      version: 1,
      merge: (persisted, current) => ({
        ...current,
        ...(persisted as object),
        panels: { ...current.panels, ...((persisted as Partial<Prefs>)?.panels ?? {}) },
      }),
    },
  ),
);

export function resolvedTheme(pref: ThemePref): "light" | "dark" {
  if (pref !== "system") return pref;
  return typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export const PANEL_LIMITS = { left: [240, 460], right: [300, 560] } as const;
export const clampPanel = (side: "left" | "right", w: number) =>
  Math.round(Math.max(PANEL_LIMITS[side][0], Math.min(PANEL_LIMITS[side][1], w)));
