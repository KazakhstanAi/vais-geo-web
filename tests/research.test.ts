/// <reference types="node" />
/**
 * Integration tests for the experimental M1.1 research products.
 * They run against the files actually served from public/research/m11 (not mocks).
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { buildDataset, layersFor } from "../src/api/mock/generate";
import { en } from "../src/i18n/en";
import { ru } from "../src/i18n/ru";
import { decodeCog } from "../src/research/data";
import {
  cellAt,
  cellCenter,
  classifyMeasurementQuality,
  classifyRegistration,
  gridCorners,
  gridFromGeotransform,
  maskedValues,
  maskOutline,
  measurementQualitySummary,
  median,
  registrationPoints,
  renderRgba,
  sameGrid,
  sample,
  thresholdStats,
  type Raster,
} from "../src/research/grid";
import {
  FORBIDDEN_QUANTITIES,
  RESEARCH_LAYERS,
  SUPPORT_MASKS,
  THRESHOLD_RANGE,
  layerByKey,
} from "../src/research/layers";
import { LIMITATION_CODES, limitationCode } from "../src/research/limitations";
import { DeliveryReceipt, ResearchManifest, ScientificQc, parseTopsApp } from "../src/research/manifest";

const DIR = join(process.cwd(), "public/research/m11");
const json = (f: string) => JSON.parse(readFileSync(join(DIR, f), "utf8")) as unknown;
const manifest = ResearchManifest.parse(json("layer-manifest.json"));
const qc = ScientificQc.parse(json("scientific-qc.json"));
const delivery = DeliveryReceipt.parse(json("delivery.json"));
const grid = gridFromGeotransform(manifest.items[0]!.geotransform, manifest.items[0]!.shape);
const item = (id: string) => manifest.items.find((i) => i.id === id)!;

const rasters: Record<string, Raster> = {};
async function load(file: string): Promise<Raster> {
  const b = readFileSync(join(DIR, file));
  return decodeCog(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
}

beforeAll(async () => {
  for (const f of [...RESEARCH_LAYERS.map((l) => l.file), ...SUPPORT_MASKS.map((m) => m.file)])
    rasters[f] = await load(f);
}, 60_000);

const SAR_PAIR = ["2025-08-18T01:33:45.460000Z", "2025-08-30T01:34:12.767000Z"];
const DISPLACEMENT_UNITS = /\b(mm|cm|m)(\/(yr|year|day))?\b|мм|см\/|м\/год/i;

/* ======================================================================= metadata */
describe("research bundle: layer metadata", () => {
  it("parses the manifest as an experimental, under-review, undeployed snapshot", () => {
    expect(manifest.experimental).toBe(true);
    expect(manifest.status).toBe("under_review");
    expect(manifest.review_status).toBe("conditionally_accepted_research_only");
    for (const i of manifest.items) {
      expect(i.download_href).toBeNull();
      expect(i.tile_template).toBeNull();
      expect(i.quality.reason_codes).toContain("MEASUREMENT_QUALITY_UNVALIDATED");
      expect(i.provenance.geometry_version).toMatch(/not authoritative TSF boundary/);
    }
  });

  it("maps every displayed layer to a manifest item with the same units string", () => {
    for (const spec of RESEARCH_LAYERS) {
      if (!spec.manifestId) continue;
      const it = item(spec.manifestId);
      expect(it, spec.key).toBeDefined();
      expect(it.units).toBe(spec.manifestUnits);
      expect(it.bundle_asset_href).toBe(spec.file);
    }
    // the only non-manifest layer is the first-pilot phase-sigma export, marked diagnostic
    const extra = RESEARCH_LAYERS.filter((l) => !l.manifestId);
    expect(extra.map((l) => l.key)).toEqual(["phase_consistency"]);
    expect(extra[0]!.diagnostic).toBe(true);
  });

  it("keeps all products on one grid, matching the decoded COGs", () => {
    for (const i of manifest.items) expect(sameGrid(gridFromGeotransform(i.geotransform, i.shape), grid)).toBe(true);
    for (const [file, r] of Object.entries(rasters)) {
      expect([r.height, r.width], file).toEqual([grid.height, grid.width]);
    }
    expect(gridCorners(grid)[0]).toEqual([grid.x0, grid.y0]);
  });

  it("records the SAR pair interval and the optical sensing time per layer", () => {
    const ids = manifest.acquisitions.map((a) => a.id).sort();
    for (const spec of RESEARCH_LAYERS.filter((l) => l.manifestId)) {
      const it = item(spec.manifestId!);
      if (spec.sensor === "s1") {
        expect(it.sensing_interval, spec.key).toEqual(SAR_PAIR);
        expect([...it.provenance.source_ids].sort()).toEqual(ids);
      }
      if (spec.sensor === "s2") {
        expect(it.sensing_interval, spec.key).toBeNull();
        expect(it.provenance.sensing_at).toBe("2025-08-19T06:34:27.380000Z");
      }
    }
    expect(manifest.acquisitions.map((a) => a.name.slice(0, 3))).toEqual(["S1C", "S1C"]);
  });

  it("serves byte-identical files with the published checksums", () => {
    for (const f of delivery.files) {
      const got = createHash("sha256")
        .update(readFileSync(join(DIR, f.path)))
        .digest("hex");
      expect(got, f.path).toBe(f.sha256);
      const m = manifest.items.find((i) => i.bundle_asset_href === f.path);
      if (m) expect(got).toBe(m.local_asset.sha256);
    }
    // every served raster is listed in the receipt
    const tifs = readdirSync(DIR).filter((f) => f.endsWith(".tif"));
    expect(tifs.sort()).toEqual(
      delivery.files
        .filter((f) => f.path.endsWith(".tif"))
        .map((f) => f.path)
        .sort(),
    );
  });

  it("reads processing parameters from the shipped topsApp configuration", () => {
    const tops = parseTopsApp(readFileSync(join(DIR, "pilot-topsApp.xml"), "utf8"));
    expect(tops).toEqual({ rangeLooks: 20, azimuthLooks: 4, swaths: "[3]", polarization: "vv", unwrap: false });
  });

  it("maps every limitation sentence of the bundle to a localised text", () => {
    for (const s of [...manifest.limitations, ...qc.masks_limitations]) expect(limitationCode(s), s).not.toBeNull();
    for (const code of Object.values(LIMITATION_CODES)) {
      expect(en.researchMode.limit[code]).toBeTruthy();
      expect(ru.researchMode.limit[code]).toBeTruthy();
    }
  });
});

/* ========================================================================== units */
describe("research bundle: scientific units", () => {
  const values = (key: string) => {
    const spec = layerByKey(key)!;
    return maskedValues(rasters[spec.file]!.bands[0]!, null, rasters[spec.file]!.nodata);
  };
  const range = (v: Float64Array) => [Math.min(...v), Math.max(...v)];

  it("wrapped phases are radians within [−π, π] and use a cyclic scale", () => {
    for (const key of ["phase", "phase_unfiltered", "phase_filter_change"]) {
      const spec = layerByKey(key)!;
      expect(spec.shortUnit).toBe("rad");
      expect(spec.manifestUnits.startsWith("rad")).toBe(true);
      expect(spec.render.type).toBe("cyclic");
      const [lo, hi] = range(values(key));
      expect(lo).toBeGreaterThanOrEqual(-Math.PI);
      expect(hi).toBeLessThanOrEqual(Math.PI);
    }
    expect(layerByKey("phase_filter_change")!.manifestUnits).toMatch(/not displacement/);
  });

  it("coherence estimators are unitless within [0, 1]", () => {
    for (const key of ["coherence", "phase_consistency"]) {
      expect(layerByKey(key)!.shortUnit).toBe("unitless");
      const [lo, hi] = range(values(key));
      expect(lo).toBeGreaterThanOrEqual(0);
      expect(hi).toBeLessThanOrEqual(1);
    }
  });

  it("SAR amplitude is labelled uncalibrated (never dB or sigma0)", () => {
    const spec = layerByKey("amplitude")!;
    expect(spec.manifestUnits).toMatch(/uncalibrated/);
    expect(spec.shortUnit).toBe("amplitude_uncal");
    expect(en.researchMode.shortUnit.amplitude_uncal).toMatch(/uncalibrated/);
    expect(ru.researchMode.shortUnit.amplitude_uncal).toMatch(/без калибровки/);
  });

  it("optical layers keep their stated meaning", () => {
    expect(layerByKey("ndwi")!.manifestUnits).toMatch(/not a validated water classification/);
    const [lo, hi] = range(values("ndwi"));
    expect(lo).toBeGreaterThanOrEqual(-1);
    expect(hi).toBeLessThanOrEqual(1);
    const rgb = rasters["true_color_reflectance.tif"]!;
    expect(rgb.bands).toHaveLength(3);
    expect(layerByKey("s2_rgb")!.manifestUnits).toBe("BOA reflectance RGB");
  });

  it("no research layer or unit label uses a displacement or velocity unit", () => {
    for (const spec of RESEARCH_LAYERS) expect(spec.manifestUnits).not.toMatch(DISPLACEMENT_UNITS);
    for (const d of [en, ru])
      for (const u of Object.values(d.researchMode.shortUnit)) expect(u).not.toMatch(DISPLACEMENT_UNITS);
  });

  it("missing values stay missing: NaN cells render transparent and sample as null", () => {
    const coh = rasters["coherence.tif"]!;
    const i = Array.from(coh.bands[0]!).findIndex((v) => Number.isNaN(v));
    expect(i).toBeGreaterThanOrEqual(0);
    const row = Math.floor(i / coh.width);
    const col = i % coh.width;
    expect(sample(coh, row, col)).toBeNull();
    const rgba = renderRgba(layerByKey("coherence")!, coh);
    expect(rgba[i * 4 + 3]).toBe(0);
  });

  it("point inspection maps coordinates to the right cell", () => {
    const c = cellCenter(grid, 84, 223);
    expect(cellAt(grid, c[0], c[1])).toEqual({ row: 84, col: 223 });
    expect(cellAt(grid, grid.x0 - 0.001, grid.y0)).toBeNull();
    expect(cellAt(grid, grid.x0 + grid.width * grid.dx + 1e-9, c[1])).toBeNull();
  });
});

/* ========================================================== unknown measurement quality */
describe("research bundle: unknown measurement quality", () => {
  it("the measurement-quality mask is unassessed everywhere", () => {
    const s = measurementQualitySummary(rasters["measurement_quality_mask.tif"]!);
    expect(s).toEqual({ total: grid.width * grid.height, unassessed: grid.width * grid.height, unknown: 0 });
    expect(item("m11-measurement_quality_mask").quality.valid_fraction).toBeNull();
    expect(item("m11-measurement_quality_mask").units).toMatch(/never a measurement acceptance mask/);
  });

  it("no code is ever classified as accepted or rejected", () => {
    expect(classifyMeasurementQuality(255)).toBe("unassessed");
    expect(classifyMeasurementQuality(null)).toBe("unassessed");
    for (const code of [0, 1, 2, 100, 254]) expect(classifyMeasurementQuality(code)).toBe("unknown_code");
  });

  it("registration classes are diagnostic only and unknown codes stay unknown", () => {
    expect([0, 1, 2, 7, null].map(classifyRegistration)).toEqual([
      "unassessed",
      "ncc_qualified",
      "inconclusive",
      "unknown_code",
      "unassessed",
    ]);
    const pts = registrationPoints(rasters["registration_assessment_points.tif"]!, grid);
    expect(pts.features).toHaveLength(15);
    expect(pts.features.filter((f) => f.properties!.cls === "ncc_qualified")).toHaveLength(5);
  });

  it("interface wording reports quality as unassessed, never as validated", () => {
    expect(en.researchMode.quality.unassessed).toBe("Unassessed");
    expect(ru.researchMode.quality.unassessed).toBe("Не оценено");
    expect(en.researchMode.quality.notAssessed).toBe("not assessed");
    for (const d of [en, ru]) {
      const text = d.researchMode.quality.text("1");
      expect(text).toMatch(/255/);
    }
  });
});

/* ================================================================ QC reproduction */
describe("research bundle: reproduces the scientific QC", () => {
  const coh = () => rasters["coherence.tif"]!.bands[0]!;
  const roi = () => rasters["analysis_roi_mask.tif"]!.bands[0]!;
  const valid = () => rasters["valid_mask.tif"]!.bands[0]!;

  it("ROI and support cell counts", () => {
    const count = (b: ArrayLike<number>, m?: ArrayLike<number>) =>
      Array.from(b).filter((v, i) => v === 1 && (!m || m[i] === 1)).length;
    expect(count(roi())).toBe(qc.roi_cells);
    expect(count(valid(), roi())).toBe(qc.guarded_valid_roi_cells);
    expect(count(rasters["optical_clear_mask.tif"]!.bands[0]!, roi())).toBe(qc.optical_clear_roi_cells);
    expect(count(rasters["geometric_coverage_mask.tif"]!.bands[0]!, roi())).toBe(qc.geometry_covered_roi_cells);
    expect(count(rasters["finite_data_mask.tif"]!.bands[0]!, roi())).toBe(qc.finite_roi_cells);
  });

  it("coherence threshold counts match every row of the QC table", () => {
    for (const row of qc.threshold_sensitivity) {
      const s = thresholdStats(coh(), roi(), valid(), row.threshold);
      expect(s.qualified, `≥ ${row.threshold}`).toBe(row.qualified_cells);
      expect(s.denominator).toBe(qc.roi_cells);
      expect(s.fraction).toBeCloseTo(row.fraction_of_roi, 12);
    }
    expect(THRESHOLD_RANGE.initial).toBe(0.4);
  });

  it("primary SLC coherence and filtered phase consistency are different quantities", () => {
    const m1 = median(maskedValues(coh(), roi()));
    const m2 = median(maskedValues(rasters["filtered_phase_coherence.tif"]!.bands[0]!, roi()));
    expect(m1).toBeCloseTo(0.43734148, 6);
    expect(m2).toBeCloseTo(0.97095, 4);
    expect(layerByKey("coherence")!.quantity).toBe("primary_slc_coherence");
    expect(layerByKey("phase_consistency")!.quantity).toBe("filtered_phase_consistency");
    expect(layerByKey("phase_consistency")!.diagnostic).toBe(true);
  });

  it("the derived ROI outline is closed along cell edges", () => {
    const f = maskOutline(roi(), grid);
    const ends = new Map<string, number>();
    for (const line of f.geometry.coordinates)
      for (const p of [line[0]!, line[line.length - 1]!]) {
        const k = p.map((x) => x.toFixed(9)).join(",");
        ends.set(k, (ends.get(k) ?? 0) + 1);
      }
    // every vertex of a closed rectilinear outline joins an even number of segment ends
    for (const n of ends.values()) expect(n % 2).toBe(0);
  });
});

/* ============================================================ research/demo separation */
describe("research and demo modes are separate", () => {
  const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
  const researchSources = [
    "src/research/data.ts",
    "src/research/grid.ts",
    "src/research/layers.ts",
    "src/research/manifest.ts",
    "src/research/limitations.ts",
    "src/pages/ResearchExplorer.tsx",
  ];

  it("research code never imports the synthetic generator or the demo adapter", () => {
    for (const p of researchSources) {
      const s = src(p);
      expect(s, p).not.toMatch(/from ["'][./]*(api\/mock|map\/synthetic|api\/client|api\/queries)/);
      expect(s, p).not.toMatch(/synthetic:\/\//);
    }
  });

  it("demo code never references research assets", () => {
    for (const p of [
      "src/api/mock/generate.ts",
      "src/api/mock/mockAdapter.ts",
      "src/map/synthetic.ts",
      "src/api/mock/scenarios.ts",
    ])
      expect(src(p), p).not.toMatch(/research\/m11|m11-/);
  });

  it("the demo registry keeps Altyntau without geometry or measurements", () => {
    const ds = buildDataset(new Date("2026-12-09T00:00:00Z"));
    const alt = ds.sites.find((s) => s.id === "altyntau")!;
    expect(alt.is_synthetic).toBe(false);
    expect(alt.location).toBeNull();
    expect(layersFor(ds, "altyntau", null).map((l) => l.kind)).toEqual(["aoi.boundary"]);
  });

  it("research mode offers no displacement, velocity, anomaly or safety quantity", () => {
    const words = new RegExp(FORBIDDEN_QUANTITIES.join("|"), "i");
    for (const spec of RESEARCH_LAYERS) {
      expect(spec.key).not.toMatch(words);
      expect(spec.quantity).not.toMatch(words);
    }
    for (const d of [en, ru])
      for (const title of Object.values(d.researchMode.title))
        expect(title).not.toMatch(/displacement|velocity|anomal|probabilit|смещени|скорост|аномал|вероятн/i);
  });

  it("research layers are never marked synthetic and demo layers never experimental", () => {
    for (const i of manifest.items) expect(i.experimental).toBe(true);
    const ds = buildDataset(new Date("2026-12-09T00:00:00Z"));
    for (const s of ds.sites.filter((x) => x.is_synthetic))
      for (const l of layersFor(ds, s.id, null)) {
        expect(l.is_synthetic).toBe(true);
        expect(JSON.stringify(l)).not.toMatch(/research\/m11/);
      }
  });
});
