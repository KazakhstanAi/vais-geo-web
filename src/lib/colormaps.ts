import type { ColormapId } from "../api/contracts";

type RGB = [number, number, number];

/**
 * Perceptually ordered, colour-vision-deficiency-aware colour maps.
 * vik/roma/batlow are hand-sampled approximations of Crameri's Scientific Colour Maps
 * (doi:10.5281/zenodo.1243862). Replace with the published LUTs before live data.
 */
const STOPS: Record<ColormapId, string[]> = {
  vik: ["#001261", "#0b4a8c", "#5d9ac2", "#d6e3eb", "#f2ecea", "#e4c3a5", "#c37d4c", "#8a3a14", "#590008"],
  roma: ["#7e1700", "#a9591b", "#cf9f45", "#e8e3a0", "#a5dcc7", "#4fa3c9", "#2b5fb3", "#1a3399"],
  batlow: ["#011959", "#104261", "#245f62", "#4a7449", "#7d8530", "#b89333", "#eea263", "#fcb4b4", "#faccfa"],
  blues: ["#f4f7fb", "#c9dcee", "#8fb9dc", "#4c8cc4", "#1f5c9c", "#0b2f61"],
  greens: ["#f5f8ec", "#d0e4b4", "#9ac57e", "#5a9a52", "#2a6b3a", "#0f3d24"],
  greys: ["#111111", "#555555", "#999999", "#dddddd"],
  oranges: ["#fbf1e6", "#f4cfa8", "#e79b62", "#c9642d", "#8f3a14"],
  // Cyclic (first stop = last stop) for wrapped phase in radians: -π and +π share one colour.
  // Hand-sampled approximation of a twilight-type cyclic map; 0 rad is the dark midpoint.
  phase: [
    "#e2d9e2",
    "#a6bbcf",
    "#6a8bc1",
    "#5b54a6",
    "#3f1f5c",
    "#2f1436",
    "#5e1f47",
    "#8e3248",
    "#b55e4c",
    "#cf9a85",
    "#e2d9e2",
  ],
};

function hex(h: string): RGB {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const LUT_CACHE = new Map<ColormapId, RGB[]>();

/** 256-entry lookup table. */
export function lut(id: ColormapId): RGB[] {
  const cached = LUT_CACHE.get(id);
  if (cached) return cached;
  const stops = STOPS[id].map(hex);
  const out: RGB[] = [];
  for (let i = 0; i < 256; i++) {
    const p = (i / 255) * (stops.length - 1);
    const k = Math.min(Math.floor(p), stops.length - 2);
    const f = p - k;
    const a = stops[k]!;
    const b = stops[k + 1]!;
    out.push([0, 1, 2].map((c) => Math.round(a[c]! + (b[c]! - a[c]!) * f)) as RGB);
  }
  LUT_CACHE.set(id, out);
  return out;
}

export function colorAt(id: ColormapId, value: number, domain: [number, number]): RGB {
  const [lo, hi] = domain;
  const t = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  return lut(id)[Math.round(t * 255)]!;
}

export function cssGradient(id: ColormapId): string {
  return `linear-gradient(to right, ${STOPS[id].join(", ")})`;
}

export function rgbCss([r, g, b]: RGB): string {
  return `rgb(${r} ${g} ${b})`;
}
