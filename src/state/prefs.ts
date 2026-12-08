import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ThemePref = "system" | "light" | "dark";
export type LocalePref = "en" | "ru" | "kk";

interface Prefs {
  theme: ThemePref;
  locale: LocalePref;
  coordFormat: "decimal" | "dms";
  basemap: "osm" | "none";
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
      setTheme: (theme) => set({ theme }),
      setLocale: (locale) => set({ locale }),
      setCoordFormat: (coordFormat) => set({ coordFormat }),
      setBasemap: (basemap) => set({ basemap }),
    }),
    { name: "vais-geo-prefs", version: 1 },
  ),
);

export function resolvedTheme(pref: ThemePref): "light" | "dark" {
  if (pref !== "system") return pref;
  return typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}
