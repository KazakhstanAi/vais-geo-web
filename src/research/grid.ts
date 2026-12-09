import { colorAt, lut } from "../lib/colormaps";
import type { ResearchLayerSpec } from "./layers";

/** All M1.1 products share one EPSG:4326 grid; pixel-is-area, north-up. */
export interface Grid {
  width: number;
  height: number;
  x0: number;
  dx: number;
  y0: number;
  dy: number;
}

export type Band = Float32Array | Float64Array | Uint8Array | Uint16Array | Int16Array;

export interface Raster {
  width: number;
  height: number;
  bands: Band[];
  nodata: number | null;
}

/** GDAL geotransform [x0, dx, rx, y0, ry, dy] + manifest shape [rows, cols]. */
export function gridFromGeotransform(gt: readonly number[], shape: readonly [number, number]): Grid {
  if (gt[2] !== 0 || gt[4] !== 0) throw new Error("rotated grids are not supported");
  return { x0: gt[0]!, dx: gt[1]!, y0: gt[3]!, dy: gt[5]!, height: shape[0], width: shape[1] };
}

export function sameGrid(a: Grid, b: Grid, eps = 1e-12): boolean {
  return (
    a.width === b.width &&
    a.height === b.height &&
    Math.abs(a.x0 - b.x0) < eps &&
    Math.abs(a.y0 - b.y0) < eps &&
    Math.abs(a.dx - b.dx) < eps &&
    Math.abs(a.dy - b.dy) < eps
  );
}

export function gridBounds(g: Grid): { west: number; east: number; north: number; south: number } {
  return { west: g.x0, east: g.x0 + g.width * g.dx, north: g.y0, south: g.y0 + g.height * g.dy };
}

/** MapLibre image-source corners: TL, TR, BR, BL. */
export function gridCorners(g: Grid): [[number, number], [number, number], [number, number], [number, number]] {
  const b = gridBounds(g);
  return [
    [b.west, b.north],
    [b.east, b.north],
    [b.east, b.south],
    [b.west, b.south],
  ];
}

export function cellAt(g: Grid, lng: number, lat: number): { row: number; col: number } | null {
  const col = Math.floor((lng - g.x0) / g.dx);
  const row = Math.floor((lat - g.y0) / g.dy);
  if (col < 0 || row < 0 || col >= g.width || row >= g.height) return null;
  return { row, col };
}

export function cellCenter(g: Grid, row: number, col: number): [number, number] {
  return [g.x0 + (col + 0.5) * g.dx, g.y0 + (row + 0.5) * g.dy];
}

/** Approximate cell size in metres at the grid centre (spherical earth). */
export function cellSizeMetres(g: Grid): { x: number; y: number } {
  const R = 6371008.8;
  const lat = ((g.y0 + (g.height / 2) * g.dy) * Math.PI) / 180;
  return {
    x: Math.abs(g.dx) * (Math.PI / 180) * R * Math.cos(lat),
    y: Math.abs(g.dy) * (Math.PI / 180) * R,
  };
}

export function isMissing(v: number | undefined, nodata: number | null): boolean {
  return v === undefined || Number.isNaN(v) || (nodata !== null && v === nodata);
}

export function sample(r: Raster, row: number, col: number, band = 0): number | null {
  const v = r.bands[band]?.[row * r.width + col];
  return isMissing(v, r.nodata) ? null : v!;
}

/** Values of `band` where `mask` (optional) is 1 and the value is finite. */
export function maskedValues(values: Band, mask?: Band | null, nodata: number | null = null): Float64Array {
  const out: number[] = [];
  for (let i = 0; i < values.length; i++) {
    if (mask && mask[i] !== 1) continue;
    const v = values[i]!;
    if (!isMissing(v, nodata)) out.push(v);
  }
  return Float64Array.from(out);
}

/** Linear-interpolated percentile (numpy default). */
export function percentile(values: Float64Array, p: number): number {
  if (!values.length) return NaN;
  const s = Float64Array.from(values).sort();
  const pos = (p / 100) * (s.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo]! + (s[hi]! - s[lo]!) * (pos - lo);
}

export const median = (v: Float64Array) => percentile(v, 50);

export interface ThresholdStats {
  threshold: number;
  qualified: number;
  denominator: number;
  fraction: number;
}

/**
 * Cells with primary SLC coherence ≥ threshold inside the derived ROI and valid support.
 * The denominator is every supported ROI cell — low-coherence cells are never dropped from it.
 */
export function thresholdStats(coherence: Band, roi: Band, valid: Band, threshold: number): ThresholdStats {
  let qualified = 0;
  let denominator = 0;
  for (let i = 0; i < coherence.length; i++) {
    if (roi[i] !== 1 || valid[i] !== 1) continue;
    const v = coherence[i]!;
    if (Number.isNaN(v)) continue;
    denominator++;
    // float32 storage: compare the stored value against the float32 threshold, as numpy does
    if (v >= Math.fround(threshold)) qualified++;
  }
  return { threshold, qualified, denominator, fraction: denominator ? qualified / denominator : 0 };
}

export type MeasurementQualityClass = "unassessed" | "unknown_code";

/**
 * Measurement-quality codes. 255 means "unassessed". The bundle defines no acceptance class,
 * so every other code is reported as unknown — never as accepted or rejected.
 */
export function classifyMeasurementQuality(code: number | null): MeasurementQualityClass {
  return code === 255 || code === null ? "unassessed" : "unknown_code";
}

export function measurementQualitySummary(r: Raster): { total: number; unassessed: number; unknown: number } {
  const b = r.bands[0]!;
  let unassessed = 0;
  for (let i = 0; i < b.length; i++) if (b[i] === 255) unassessed++;
  return { total: b.length, unassessed, unknown: b.length - unassessed };
}

export type RegistrationClass = "unassessed" | "ncc_qualified" | "inconclusive" | "unknown_code";
export function classifyRegistration(code: number | null): RegistrationClass {
  if (code === null || code === 0) return "unassessed";
  if (code === 1) return "ncc_qualified";
  if (code === 2) return "inconclusive";
  return "unknown_code";
}

/* ------------------------------------------------------------------ vectors */

/** Outline of a binary mask along cell edges (MultiLineString, merged into straight runs). */
export function maskOutline(mask: Band, g: Grid): GeoJSON.Feature<GeoJSON.MultiLineString> {
  const on = (r: number, c: number) => r >= 0 && c >= 0 && r < g.height && c < g.width && mask[r * g.width + c] === 1;
  const lines: [number, number][][] = [];
  const x = (c: number) => g.x0 + c * g.dx;
  const y = (r: number) => g.y0 + r * g.dy;
  // horizontal edges between row r-1 and r
  for (let r = 0; r <= g.height; r++) {
    let start = -1;
    for (let c = 0; c <= g.width; c++) {
      const edge = c < g.width && on(r - 1, c) !== on(r, c);
      if (edge && start < 0) start = c;
      if (!edge && start >= 0) {
        lines.push([
          [x(start), y(r)],
          [x(c), y(r)],
        ]);
        start = -1;
      }
    }
  }
  // vertical edges between col c-1 and c
  for (let c = 0; c <= g.width; c++) {
    let start = -1;
    for (let r = 0; r <= g.height; r++) {
      const edge = r < g.height && on(r, c - 1) !== on(r, c);
      if (edge && start < 0) start = r;
      if (!edge && start >= 0) {
        lines.push([
          [x(c), y(start)],
          [x(c), y(r)],
        ]);
        start = -1;
      }
    }
  }
  return { type: "Feature", geometry: { type: "MultiLineString", coordinates: lines }, properties: {} };
}

/** Diagnostic registration centres as points (classes 1 and 2 only). */
export function registrationPoints(r: Raster, g: Grid): GeoJSON.FeatureCollection<GeoJSON.Point> {
  const b = r.bands[0]!;
  const features: GeoJSON.Feature<GeoJSON.Point>[] = [];
  for (let i = 0; i < b.length; i++) {
    const v = b[i]!;
    if (v !== 1 && v !== 2) continue;
    const row = Math.floor(i / g.width);
    const col = i % g.width;
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: cellCenter(g, row, col) },
      properties: { cls: classifyRegistration(v) },
    });
  }
  return { type: "FeatureCollection", features };
}

/* ------------------------------------------------------------------ rendering */

export interface RenderOptions {
  /** Overrides the registry domain (used for the amplitude percentile stretch). */
  domain?: [number, number];
}

/** RGBA pixels for one layer. Missing values are fully transparent; nothing is interpolated. */
export function renderRgba(spec: ResearchLayerSpec, r: Raster, opts: RenderOptions = {}): Uint8ClampedArray {
  const n = r.width * r.height;
  const out = new Uint8ClampedArray(n * 4);
  const R = spec.render;
  const put = (i: number, c: readonly number[], a = 255) => {
    out[i * 4] = c[0]!;
    out[i * 4 + 1] = c[1]!;
    out[i * 4 + 2] = c[2]!;
    out[i * 4 + 3] = a;
  };
  const b0 = r.bands[0]!;
  if (R.type === "rgb") {
    const [lo, hi] = opts.domain ?? R.domain;
    for (let i = 0; i < n; i++) {
      const v = [r.bands[0]![i]!, r.bands[1]![i]!, r.bands[2]![i]!];
      if (v.some((x) => isMissing(x, r.nodata))) continue;
      put(
        i,
        v.map((x) => Math.round(Math.max(0, Math.min(1, (x - lo) / (hi - lo))) * 255)),
      );
    }
  } else if (R.type === "continuous" || R.type === "cyclic") {
    const dom = opts.domain ?? R.domain;
    const log = R.type === "continuous" && R.scale === "log";
    const d: [number, number] = log ? [Math.log10(dom[0]), Math.log10(dom[1])] : dom;
    const table = lut(R.colormap);
    for (let i = 0; i < n; i++) {
      const v = b0[i]!;
      if (isMissing(v, r.nodata) || (log && v <= 0)) continue;
      if (R.type === "cyclic") {
        // wrap into the domain so -π and +π share a colour
        const span = d[1] - d[0];
        const t = (((v - d[0]) % span) + span) % span;
        put(i, table[Math.round((t / span) * 255) % 256]!);
      } else put(i, colorAt(R.colormap, log ? Math.log10(v) : v, d));
    }
  } else if (R.type === "categorical") {
    const map = new Map(R.classes.map((c) => [c.value, hexRgb(c.color)]));
    for (let i = 0; i < n; i++) {
      const c = map.get(b0[i]!);
      if (c) put(i, c);
    }
  } else if (R.type === "mask-hatch") {
    for (let i = 0; i < n; i++) {
      if (b0[i] !== R.drawWhere) continue;
      const row = Math.floor(i / r.width);
      const col = i % r.width;
      if ((row + col) % 6 < 2) put(i, R.color, 230);
      else put(i, [0, 0, 0], 40);
    }
  } else if (R.type === "mask-fill") {
    for (let i = 0; i < n; i++) if (b0[i] === 1) put(i, R.color, 200);
  }
  return out;
}

/** Threshold selection overlay: magenta where coherence ≥ threshold inside the ROI. */
export function renderThreshold(coherence: Band, roi: Band, valid: Band, threshold: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(coherence.length * 4);
  const th = Math.fround(threshold);
  for (let i = 0; i < coherence.length; i++) {
    if (roi[i] !== 1 || valid[i] !== 1) continue;
    const v = coherence[i]!;
    if (Number.isNaN(v) || v < th) continue;
    out[i * 4] = 236;
    out[i * 4 + 1] = 64;
    out[i * 4 + 2] = 200;
    out[i * 4 + 3] = 210;
  }
  return out;
}

export const THRESHOLD_COLOR = "rgb(236 64 200)";

function hexRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
