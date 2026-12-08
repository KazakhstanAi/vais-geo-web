/**
 * Renders synthetic demonstration rasters ("synthetic://site/kind?…") to PNG data URLs.
 * Live mode uses TiTiler tiles via same-origin /tiles instead; this module is demo-only.
 * No-data pixels are transparent; a separate hatch layer marks them (never coloured as zero).
 */
import * as F from "../api/mock/fields";
import { DEMO_SITES, EXTENT_HALF_M } from "../api/mock/scenarios";
import type { ColormapId, LayerKind } from "../api/contracts";
import { colorAt } from "../lib/colormaps";
import { parseISO } from "../lib/dates";

const N = 220;
const cache = new Map<string, string>();

type Px = [number, number, number, number] | null;

function pixelFn(kind: LayerKind, siteId: string, p: URLSearchParams): ((x: number, y: number) => Px) | null {
  const s = DEMO_SITES.find((d) => d.id === siteId);
  if (!s) return null;
  const d = (k: string) => parseISO(p.get(k) ?? "2025-01-01");
  const cm = (id: ColormapId, v: number, dom: [number, number]): Px => [...colorAt(id, v, dom), 235];
  const t = d("t");
  const r = d("r");
  switch (kind) {
    case "insar.los_velocity":
      return (x, y) => (F.isValid(s, x, y) ? cm("vik", F.velocityMean(s, x, y), [-30, 30]) : null);
    case "insar.los_displacement": {
      const t0 = d("t0");
      const tc = d("tc");
      return (x, y) => (F.isValid(s, x, y) ? cm("vik", F.displacement(s, x, y, t, t0, tc), [-30, 30]) : null);
    }
    case "insar.velocity_change":
      return (x, y) => (F.isValid(s, x, y) ? cm("roma", F.velocityB(s, x, y) - F.velocityA(s, x, y), [-25, 25]) : null);
    case "insar.coherence":
      return (x, y) => cm("batlow", F.coherence(s, x, y), [0, 1]);
    case "insar.uncertainty":
      return (x, y) => (F.isValid(s, x, y) ? cm("oranges", F.uncertainty(s, x, y), [0, 8]) : null);
    case "insar.valid_coverage":
      // hatch pattern on invalid pixels
      return (x, y) => {
        if (F.isValid(s, x, y)) return null;
        const i = Math.round(((x + EXTENT_HALF_M) / (2 * EXTENT_HALF_M)) * N);
        const j = Math.round(((EXTENT_HALF_M - y) / (2 * EXTENT_HALF_M)) * N);
        return (i + j) % 6 === 0 ? [176, 167, 192, 210] : [120, 110, 135, 22];
      };
    case "s2.truecolor":
      return (x, y) => {
        const c = F.trueColor(s, x, y, t, r);
        return [c[0] * 255, c[1] * 255, c[2] * 255, 255];
      };
    case "s2.falsecolor":
      return (x, y) => {
        const water = F.ndwi(s, x, y, t, r) > 0;
        const g = F.ndvi(s, x, y, t, r);
        if (water) return [20, 30, 70, 255];
        return [Math.min(255, 90 + g * 400), 80 + g * 60, 70 + g * 40, 255];
      };
    case "s2.ndvi":
      return (x, y) => cm("greens", F.ndvi(s, x, y, t, r), [-0.2, 0.6]);
    case "s2.ndwi":
      return (x, y) => cm("blues", F.ndwi(s, x, y, t, r), [-0.5, 0.8]);
    case "s2.water_mask":
      return (x, y) => (F.ndwi(s, x, y, t, r) > 0 ? [47, 111, 179, 220] : null);
    case "change.surface": {
      const t0 = d("t0");
      return (x, y) => {
        const a = F.ndwi(s, x, y, t0, r) > 0;
        const b = F.ndwi(s, x, y, t, r) > 0;
        if (a === b) return null;
        return b ? [43, 95, 179, 230] : [201, 100, 45, 230];
      };
    }
    default:
      return null;
  }
}

export function renderSynthetic(url: string): string | null {
  const hit = cache.get(url);
  if (hit) return hit;
  const u = new URL(url.replace("synthetic://", "https://synthetic/"));
  const [, siteId, kind] = u.pathname.split("/");
  const fn = pixelFn(kind as LayerKind, siteId!, u.searchParams);
  if (!fn || typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = N;
  canvas.height = N;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(N, N);
  for (let j = 0; j < N; j++) {
    const y = EXTENT_HALF_M - ((j + 0.5) / N) * 2 * EXTENT_HALF_M;
    for (let i = 0; i < N; i++) {
      const x = -EXTENT_HALF_M + ((i + 0.5) / N) * 2 * EXTENT_HALF_M;
      const px = fn(x, y);
      if (!px) continue;
      const o = (j * N + i) * 4;
      img.data[o] = px[0];
      img.data[o + 1] = px[1];
      img.data[o + 2] = px[2];
      img.data[o + 3] = px[3];
    }
  }
  ctx.putImageData(img, 0, 0);
  const data = canvas.toDataURL("image/png");
  if (cache.size > 120) cache.clear();
  cache.set(url, data);
  return data;
}

/** Marker icons for anomaly flags: shape encodes method (triangle = statistical, diamond = Isolation Forest). */
export function flagIcon(
  shape: "triangle" | "diamond",
  fill: string,
  stroke: string,
  hollow: boolean,
): ImageData | null {
  if (typeof document === "undefined") return null;
  const S = 28;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.beginPath();
  if (shape === "triangle") {
    ctx.moveTo(S / 2, 3);
    ctx.lineTo(S - 3, S - 4);
    ctx.lineTo(3, S - 4);
  } else {
    ctx.moveTo(S / 2, 2);
    ctx.lineTo(S - 3, S / 2);
    ctx.lineTo(S / 2, S - 2);
    ctx.lineTo(3, S / 2);
  }
  ctx.closePath();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  if (!hollow) ctx.fill();
  ctx.stroke();
  return ctx.getImageData(0, 0, S, S);
}
