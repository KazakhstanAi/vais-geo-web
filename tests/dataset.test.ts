import { describe, expect, it } from "vitest";
import {
  buildDataset,
  displacementSeries,
  inspectAt,
  layersFor,
  opticalSeries,
  qualityFor,
} from "../src/api/mock/generate";
import { createMockAdapter } from "../src/api/mock/mockAdapter";
import { DEMO_SITES, REGISTRY_SITES } from "../src/api/mock/scenarios";
import {
  anomalyFlagSchema,
  collectionSchema,
  observationSchema,
  seriesSchema,
  siteDetailSchema,
  siteSummarySchema,
} from "../src/api/schemas";
import { MONITORING_STATUSES } from "../src/api/contracts";

const now = new Date("2026-12-08T10:00:00Z");
const ds = buildDataset(now);

function km(a: [number, number], b: [number, number]) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

describe("synthetic dataset", () => {
  it("is deterministic for a given date", () => {
    const again = buildDataset(now);
    expect(JSON.stringify(again.sites)).toBe(JSON.stringify(ds.sites));
    expect(JSON.stringify(again.flags)).toBe(JSON.stringify(ds.flags));
  });

  it("covers every monitoring status", () => {
    const statuses = new Set(ds.sites.map((s) => s.status));
    for (const s of MONITORING_STATUSES) expect(statuses, s).toContain(s);
  });

  it("marks every demo object and derived product as synthetic", () => {
    for (const d of DEMO_SITES) {
      const site = ds.sites.find((s) => s.id === d.id)!;
      expect(site.is_synthetic).toBe(true);
      expect(site.limitations).toContain("synthetic_data");
      for (const l of layersFor(ds, d.id, null)) expect(l.is_synthetic).toBe(true);
    }
    expect(ds.observations.every((o) => o.is_synthetic)).toBe(true);
    expect(ds.flags.every((f) => f.is_synthetic)).toBe(true);
  });

  it("places demo objects far from real research sites", () => {
    const real = REGISTRY_SITES.flatMap((r) => (r.location ? [r.location] : []));
    for (const d of DEMO_SITES) for (const r of real) expect(km(d.center, r)).toBeGreaterThan(200);
  });

  it("never attaches measurements to real research sites", () => {
    for (const r of REGISTRY_SITES) {
      const site = ds.sites.find((s) => s.id === r.id)!;
      expect(site.is_synthetic).toBe(false);
      expect(site.status).toBe("insufficient_data");
      expect(ds.observations.filter((o) => o.site_id === r.id)).toHaveLength(0);
      expect(ds.flags.filter((f) => f.site_id === r.id)).toHaveLength(0);
      expect(displacementSeries(ds, r.id, null)).toBeNull();
      expect(layersFor(ds, r.id, null).map((l) => l.kind)).toEqual(["aoi.boundary"]);
      expect(inspectAt(ds, r.id, [62.12, 52.95])).toBeNull();
    }
  });

  it("does not invent geometry for Altyntau", () => {
    const alt = ds.sites.find((s) => s.id === "altyntau")!;
    expect(alt.location).toBeNull();
    expect(alt.geometries).toHaveLength(0);
  });

  it("keeps missing observations missing (null, never 0)", () => {
    const s = displacementSeries(ds, "demo-tsf-a", null)!;
    const invalid = s.points.filter((p) => !p.valid);
    expect(invalid.length).toBeGreaterThan(0);
    for (const p of invalid) expect(p.value).toBeNull();
    // a pond pixel has no valid measurement at all
    const pond = displacementSeries(ds, "demo-tsf-a", [67.212, 47.854])!;
    expect(pond.points.every((p) => p.value === null)).toBe(true);
  });

  it("reports anomaly scores with method calibration and never as probabilities", () => {
    for (const f of ds.flags) {
      expect(f.method.calibration_flag_rate).toBeGreaterThan(0);
      expect(Object.keys(f)).not.toContain("probability");
      expect(Object.keys(f)).not.toContain("failure_probability");
    }
  });

  it("satisfies the API contract schemas", async () => {
    const api = createMockAdapter({ now, latencyMs: 0 });
    expect(collectionSchema(siteSummarySchema).safeParse(await api.listSites()).success).toBe(true);
    for (const s of ds.sites) expect(siteDetailSchema.safeParse(s).success, s.id).toBe(true);
    expect(collectionSchema(observationSchema).safeParse(await api.listObservations({})).success).toBe(true);
    expect(collectionSchema(anomalyFlagSchema).safeParse(await api.listAnomalies(null)).success).toBe(true);
    for (const d of DEMO_SITES) {
      expect(seriesSchema.safeParse(displacementSeries(ds, d.id, null)).success).toBe(true);
      expect(seriesSchema.safeParse(opticalSeries(ds, d.id, "water_area")).success).toBe(true);
      expect(qualityFor(ds, d.id)?.is_synthetic).toBe(true);
    }
  });

  it("returns 404 for unknown objects without revealing existence", async () => {
    const api = createMockAdapter({ now, latencyMs: 0 });
    await expect(api.getSite("does-not-exist")).rejects.toMatchObject({ status: 404 });
  });

  it("supports request cancellation", async () => {
    const api = createMockAdapter({ now, latencyMs: 50 });
    const ctrl = new AbortController();
    const p = api.listSites(ctrl.signal);
    ctrl.abort();
    await expect(p).rejects.toMatchObject({ name: "AbortError" });
  });
});
