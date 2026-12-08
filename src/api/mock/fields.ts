/**
 * Pure synthetic geophysical fields for the demonstration objects (no DOM).
 * Coordinates are metres east/north of the site centre. All outputs are synthetic.
 */
import { fbm } from "../../lib/random";
import { COHERENCE_THRESHOLD, type DemoSiteDef } from "./scenarios";

const TAU = Math.PI * 2;

function inEllipse(x: number, y: number, cx: number, cy: number, rx: number, ry: number, rotDeg: number): number {
  const r = (rotDeg * Math.PI) / 180;
  const dx = x - cx;
  const dy = y - cy;
  const u = dx * Math.cos(r) + dy * Math.sin(r);
  const v = -dx * Math.sin(r) + dy * Math.cos(r);
  return (u * u) / (rx * rx) + (v * v) / (ry * ry);
}

/** Day of year 0..365 */
function doy(t: Date): number {
  return (t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86_400_000;
}

export function isWinter(t: Date): boolean {
  const m = t.getUTCMonth();
  return m === 11 || m === 0 || m === 1;
}

export function pondScale(s: DemoSiteDef, t: Date, t0: Date): number {
  const years = (t.getTime() - t0.getTime()) / (365.25 * 86_400_000);
  return 1 + 0.12 * Math.sin((TAU * (doy(t) - 100)) / 365) + s.pond.trend * years;
}

export function inPond(s: DemoSiteDef, x: number, y: number, scale = 1): boolean {
  const p = s.pond;
  return inEllipse(x, y, p.x, p.y, p.rx * scale, p.ry * scale, p.rot) <= 1;
}

export function coherence(s: DemoSiteDef, x: number, y: number): number {
  if (inPond(s, x, y, 1.1)) return 0.08 + 0.12 * fbm(x / 200, y / 200, s.seed + 3);
  const c = 0.6 + 0.45 * (fbm(x / 700, y / 700, s.seed + 1) - 0.5);
  return Math.max(0, Math.min(1, c));
}

export function isValid(s: DemoSiteDef, x: number, y: number): boolean {
  return coherence(s, x, y) >= COHERENCE_THRESHOLD;
}

function gauss(x: number, y: number, cx: number, cy: number, r: number): number {
  const d2 = (x - cx) ** 2 + (y - cy) ** 2;
  return Math.exp(-d2 / (2 * r * r));
}

/** LOS velocity, window A (before change), mm/yr. Negative = away from satellite. */
export function velocityA(s: DemoSiteDef, x: number, y: number): number {
  const bg = 4 * (fbm(x / 900, y / 900, s.seed + 7) - 0.5);
  return bg - s.bowl.amp * gauss(x, y, s.bowl.x, s.bowl.y, s.bowl.r);
}

/** LOS velocity, window B (latest 90 days), mm/yr. */
export function velocityB(s: DemoSiteDef, x: number, y: number): number {
  const h = s.hotspot;
  return velocityA(s, x, y) - (h ? h.amp * gauss(x, y, h.x, h.y, 260) : 0);
}

export function velocityMean(s: DemoSiteDef, x: number, y: number): number {
  return (velocityA(s, x, y) * 3 + velocityB(s, x, y)) / 4;
}

export function uncertainty(s: DemoSiteDef, x: number, y: number): number {
  return 1.2 + 6 * (1 - coherence(s, x, y));
}

/**
 * Cumulative LOS displacement (mm) at t relative to reference date t0.
 * The hotspot accelerates after tChange (start of window B).
 */
export function displacement(s: DemoSiteDef, x: number, y: number, t: Date, t0: Date, tChange: Date): number {
  const yrs = (t.getTime() - t0.getTime()) / (365.25 * 86_400_000);
  const seasonal = 2.2 * (Math.sin((TAU * (doy(t) - 80)) / 365) - Math.sin((TAU * (doy(t0) - 80)) / 365));
  let d = velocityA(s, x, y) * yrs + seasonal;
  if (s.hotspot && t > tChange) {
    const extra = (t.getTime() - tChange.getTime()) / (365.25 * 86_400_000);
    d -= s.hotspot.amp * gauss(x, y, s.hotspot.x, s.hotspot.y, 260) * extra;
  }
  return d;
}

/** Optical: NDWI-like water index in [-1, 1]. */
export function ndwi(s: DemoSiteDef, x: number, y: number, t: Date, t0: Date): number {
  const scale = pondScale(s, t, t0);
  const e = inEllipse(x, y, s.pond.x, s.pond.y, s.pond.rx * scale, s.pond.ry * scale, s.pond.rot);
  const n = fbm(x / 300, y / 300, s.seed + 13) - 0.5;
  return e <= 1 ? 0.45 + 0.2 * n : -0.35 + 0.25 * n;
}

export function ndvi(s: DemoSiteDef, x: number, y: number, t: Date, t0: Date): number {
  if (ndwi(s, x, y, t, t0) > 0) return -0.1;
  const season = Math.max(0, Math.sin((TAU * (doy(t) - 100)) / 365));
  const onFacility = inEllipse(x, y, 0, 0, s.facility.rx, s.facility.ry, s.facility.rot) <= 1;
  const base = onFacility ? 0.05 : 0.12 + 0.3 * season;
  return base + 0.12 * (fbm(x / 400, y / 400, s.seed + 17) - 0.5);
}

/** Synthetic true-colour reflectance (0..1 RGB) */
export function trueColor(s: DemoSiteDef, x: number, y: number, t: Date, t0: Date): [number, number, number] {
  const water = ndwi(s, x, y, t, t0) > 0;
  const n = fbm(x / 350, y / 350, s.seed + 19);
  if (water) return [0.05 + 0.03 * n, 0.09 + 0.04 * n, 0.13 + 0.05 * n];
  if (isWinter(t)) return [0.62 + 0.15 * n, 0.64 + 0.15 * n, 0.66 + 0.15 * n];
  const onFacility = inEllipse(x, y, 0, 0, s.facility.rx, s.facility.ry, s.facility.rot);
  if (onFacility <= 1 && onFacility > 0.8) return [0.42 + 0.1 * n, 0.4 + 0.1 * n, 0.37 + 0.1 * n];
  if (onFacility <= 0.8) return [0.5 + 0.12 * n, 0.47 + 0.1 * n, 0.4 + 0.1 * n];
  const g = ndvi(s, x, y, t, t0);
  return [0.34 + 0.12 * n - g * 0.2, 0.3 + 0.1 * n + g * 0.1, 0.2 + 0.08 * n - g * 0.1];
}

export function onFacility(s: DemoSiteDef, x: number, y: number): boolean {
  return inEllipse(x, y, 0, 0, s.facility.rx, s.facility.ry, s.facility.rot) <= 1;
}
