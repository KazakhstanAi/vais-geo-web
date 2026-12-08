/**
 * Deterministic synthetic dataset for demonstration mode.
 * Everything produced here carries is_synthetic: true. The schedule is generated relative to
 * "now" so freshness behaves realistically; structure and values are seeded and reproducible.
 */
import type {
  AnomalyFlag,
  GeometryVersion,
  Job,
  LayerDescriptor,
  LayerKind,
  LimitationCode,
  Observation,
  Provenance,
  QualitySummary,
  Report,
  SeriesPoint,
  SiteDetail,
  TimeSeries,
} from "../contracts";
import { addDays, parseISO, toISODate, utcMidnight } from "../../lib/dates";
import { ellipsePolygon, lngLatToMeters, squareCorners } from "../../lib/geo";
import { hashString, mulberry32 } from "../../lib/random";
import { deriveStatus } from "../../lib/status";
import * as F from "./fields";
import {
  COHERENCE_THRESHOLD,
  DEMO_SITES,
  EXTENT_HALF_M,
  OUTDATED_AFTER_DAYS,
  REGISTRY_SITES,
  REQUIRED_VALID_OBSERVATIONS,
  type DemoSiteDef,
} from "./scenarios";

export const DEMO_PROCESSOR = { name: "vais-demo-synthetic", version: "0.1.0" } as const;
const S1_ORBIT = {
  platform: "S1A" as const,
  direction: "descending" as const,
  relative_orbit: 99,
  incidence_deg: 39.2,
};

interface SiteTimeline {
  def: DemoSiteDef;
  s1: Observation[];
  s2: Observation[];
  validS1: Observation[];
  t0: Date;
  tChange: Date;
  lastS1: Date;
  s2t0: Date;
}

export interface DemoDataset {
  now: Date;
  sites: SiteDetail[];
  observations: Observation[];
  flags: AnomalyFlag[];
  jobs: Job[];
  reports: Report[];
  timelines: Map<string, SiteTimeline>;
}

function hex(n: number): string {
  return n.toString(16).padStart(8, "0");
}

function provenance(
  siteId: string,
  kind: string,
  first: string,
  last: string,
  count: number,
  now: Date,
  model?: Provenance["model"],
): Provenance {
  const h = hashString(`${siteId}:${kind}:${first}:${last}`);
  return {
    processing_run_id: `demo-run-${hex(h).slice(0, 6)}`,
    processor: { ...DEMO_PROCESSOR },
    model: model ?? null,
    config_hash: `sha256:${hex(h)}${hex(h ^ 0x5bd1e995)}`,
    input_manifest_id: `demo-manifest-${siteId}`,
    reference_area_id: kind.startsWith("insar") ? `${siteId}-ref` : null,
    acquisitions: { first, last, count },
    created_at: toISODate(now) + "T00:00:00Z",
  };
}

function buildTimeline(def: DemoSiteDef, now: Date): SiteTimeline {
  const rand = mulberry32(def.seed * 9973);
  const lastS1 = addDays(now, -def.lastS1OffsetDays);
  const s1: Observation[] = [];
  for (let k = 30; k >= 0; k--) {
    const t = addDays(lastS1, -12 * k);
    const winter = F.isWinter(t);
    let state: Observation["processing_state"] = "processed";
    let reason: string | null = null;
    if (rand() < 0.06) {
      state = "excluded";
      reason = "incomplete_burst_coverage";
    }
    if (def.scenario === "pending" && k === 0) state = "queued";
    if (def.scenario === "unavailable" && k <= 1) {
      state = "failed";
      reason = "phase_unwrapping_failed";
    }
    const coh = winter ? 0.18 + 0.1 * rand() : 0.45 + 0.2 * rand();
    s1.push({
      id: `${def.id}-s1-${toISODate(t)}`,
      site_id: def.id,
      sensor: "S1",
      product_id: `DEMO_S1A_IW_SLC_${toISODate(t).replaceAll("-", "")}_SYNTHETIC`,
      acquired_at: `${toISODate(t)}T01:${String(10 + (k % 40)).padStart(2, "0")}:00Z`,
      orbit: S1_ORBIT,
      processing_state: state,
      exclusion_reason: reason,
      quality:
        state === "processed"
          ? { valid: coh >= COHERENCE_THRESHOLD, coherence_mean: Math.round(coh * 100) / 100 }
          : undefined,
      is_synthetic: true,
    });
  }
  const s2: Observation[] = [];
  const lastS2 = addDays(lastS1, -1);
  for (let k = 73; k >= 0; k--) {
    const t = addDays(lastS2, -5 * k);
    const cloud = Math.round(rand() ** 2 * 100);
    const excluded = cloud > 40;
    s2.push({
      id: `${def.id}-s2-${toISODate(t)}`,
      site_id: def.id,
      sensor: "S2",
      product_id: `DEMO_S2B_MSIL2A_${toISODate(t).replaceAll("-", "")}_SYNTHETIC`,
      acquired_at: `${toISODate(t)}T06:${String(20 + (k % 30)).padStart(2, "0")}:00Z`,
      cloud_cover_pct: cloud,
      processing_state: excluded ? "excluded" : "processed",
      exclusion_reason: excluded ? "cloud_cover_above_40pct" : null,
      quality: excluded ? undefined : { valid: true },
      is_synthetic: true,
    });
  }
  const validS1 = s1.filter((o) => o.processing_state === "processed" && o.quality?.valid);
  const t0 = validS1.length ? utcMidnight(parseISO(validS1[0]!.acquired_at)) : lastS1;
  return {
    def,
    s1,
    s2,
    validS1,
    t0,
    tChange: addDays(lastS1, -90),
    lastS1,
    s2t0: utcMidnight(parseISO(s2[0]!.acquired_at)),
  };
}

function geometries(def: DemoSiteDef): GeometryVersion[] {
  const c = def.center;
  const src = [{ title: "Synthetic demonstration geometry (fictional location)" }];
  return [
    {
      id: `${def.id}-loc`,
      version: 1,
      role: "location_point",
      geometry: { type: "Point", coordinates: c },
      verification: "verified",
      method: "synthetic",
      sources: src,
    },
    {
      id: `${def.id}-boundary`,
      version: 1,
      role: "facility_boundary",
      geometry: ellipsePolygon(c, def.facility.rx, def.facility.ry, def.facility.rot),
      verification: "verified",
      method: "synthetic",
      sources: src,
    },
    {
      id: `${def.id}-aoi`,
      version: 1,
      role: "analysis_aoi",
      geometry: ellipsePolygon(c, def.facility.rx + 300, def.facility.ry + 300, def.facility.rot),
      verification: "verified",
      method: "synthetic",
      sources: src,
    },
    {
      id: `${def.id}-ref`,
      version: 1,
      role: "reference_area",
      geometry: ellipsePolygon(lngLatOffset(def, -1900, 1900), 220, 220),
      verification: "verified",
      method: "synthetic",
      sources: src,
    },
  ];
}

function lngLatOffset(def: DemoSiteDef, dx: number, dy: number): [number, number] {
  const [lon, lat] = def.center;
  return [lon + dx / (111_320 * Math.cos((lat * Math.PI) / 180)), lat + dy / 111_320];
}

function flagsFor(tl: SiteTimeline, now: Date): AnomalyFlag[] {
  const { def } = tl;
  const winB = { from: toISODate(tl.tChange), to: toISODate(tl.lastS1) };
  const winA = { from: toISODate(addDays(tl.tChange, -90)), to: toISODate(addDays(tl.tChange, -1)) };
  const mk = (
    n: number,
    method: AnomalyFlag["method"]["id"],
    dx: number,
    dy: number,
    score: number,
    state: AnomalyFlag["review_state"],
  ): AnomalyFlag => {
    const change = F.velocityB(def, dx, dy) - F.velocityA(def, dx, dy);
    const model =
      method === "isolation_forest"
        ? { id: "demo-iforest", name: "Isolation Forest (synthetic demo)", version: "0.1.0" }
        : { id: "demo-stat", name: "Statistical threshold (synthetic demo)", version: "0.1.0" };
    return {
      id: `${def.id}-F${String(n).padStart(3, "0")}`,
      site_id: def.id,
      method: { id: method, version: "0.1.0", calibration_flag_rate: 0.05 },
      geometry: { type: "Point", coordinates: lngLatOffset(def, dx, dy) },
      window: { a: winA, b: winB },
      feature: { name: "los_rate_change_90d", value: Math.round(change * 10) / 10, unit: "mm/yr" },
      anomaly_score: score,
      quality: {
        coherence_mean: Math.round(F.coherence(def, dx, dy) * 100) / 100,
        valid_observations: tl.validS1.length,
        required_observations: REQUIRED_VALID_OBSERVATIONS,
      },
      review_state: state,
      provenance: provenance(def.id, `assessment:${method}`, winA.from, winB.to, tl.validS1.length, now, model),
      is_synthetic: true,
    };
  };
  switch (def.scenario) {
    case "flagged": {
      const h = def.hotspot!;
      return [
        mk(1, "statistical_threshold", h.x, h.y, 3.6, "open"),
        mk(2, "isolation_forest", h.x + 70, h.y - 40, 0.71, "open"),
        mk(3, "statistical_threshold", h.x - 260, h.y + 180, 3.1, "in_review"),
        mk(4, "isolation_forest", -900, 700, 0.64, "reviewed"),
      ];
    }
    case "clear":
      return [mk(1, "statistical_threshold", -700, -500, 3.05, "reviewed")];
    case "outdated": {
      const h = def.hotspot!;
      return [mk(1, "statistical_threshold", h.x, h.y, 3.3, "open")];
    }
    case "pending":
      return [mk(1, "isolation_forest", 400, -700, 0.62, "reviewed")];
    default:
      return [];
  }
}

function jobsFor(tl: SiteTimeline): Job[] {
  const { def } = tl;
  const jobs: Job[] = [];
  const recent = tl.s1.slice(-6);
  recent.forEach((o, i) => {
    const created = addDays(utcMidnight(parseISO(o.acquired_at)), 1);
    const iso = created.toISOString();
    const state: Job["state"] =
      o.processing_state === "queued" ? "queued" : o.processing_state === "failed" ? "failed" : "succeeded";
    jobs.push({
      id: `${def.id}-job-insar-${i}`,
      site_id: def.id,
      kind: "insar_stack",
      state,
      created_at: iso,
      updated_at: iso,
      inputs: 31 - (recent.length - 1 - i),
      processor: { ...DEMO_PROCESSOR },
      error:
        state === "failed"
          ? { code: o.exclusion_reason ?? "failed", message: "Synthetic failure for demonstration" }
          : null,
      is_synthetic: true,
    });
    if (state === "succeeded") {
      jobs.push({
        id: `${def.id}-job-assess-${i}`,
        site_id: def.id,
        kind: "assessment",
        state: "succeeded",
        created_at: iso,
        updated_at: iso,
        inputs: 1,
        processor: { ...DEMO_PROCESSOR },
        is_synthetic: true,
      });
    }
  });
  const lastS2 = tl.s2.filter((o) => o.processing_state === "processed").slice(-3);
  lastS2.forEach((o, i) => {
    const iso = addDays(utcMidnight(parseISO(o.acquired_at)), 1).toISOString();
    jobs.push({
      id: `${def.id}-job-optical-${i}`,
      site_id: def.id,
      kind: "optical_indices",
      state: "succeeded",
      created_at: iso,
      updated_at: iso,
      inputs: 1,
      processor: { ...DEMO_PROCESSOR },
      is_synthetic: true,
    });
  });
  return jobs;
}

function reportsFor(tl: SiteTimeline): Report[] {
  return [0, 1, 2].map((m) => {
    const to = addDays(tl.lastS1, -30 * m);
    const from = addDays(to, -29);
    return {
      id: `${tl.def.id}-report-${m}`,
      site_id: tl.def.id,
      kind: m === 0 ? "monitoring_summary" : "timeseries_export",
      period: { from: toISODate(from), to: toISODate(to) },
      created_at: addDays(to, 1).toISOString(),
      format: "csv",
      data_version: `demo-manifest-${tl.def.id}`,
      is_synthetic: true,
    };
  });
}

function coveragePct(def: DemoSiteDef): number {
  let valid = 0;
  let total = 0;
  for (let i = -20; i <= 20; i++)
    for (let j = -20; j <= 20; j++) {
      const x = (i / 20) * (def.facility.rx + 300);
      const y = (j / 20) * (def.facility.ry + 300);
      if (
        !F.onFacility(
          { ...def, facility: { ...def.facility, rx: def.facility.rx + 300, ry: def.facility.ry + 300 } },
          x,
          y,
        )
      )
        continue;
      total++;
      if (F.isValid(def, x, y)) valid++;
    }
  return Math.round((valid / total) * 100);
}

function demoSiteDetail(tl: SiteTimeline, flags: AnomalyFlag[], now: Date): SiteDetail {
  const { def } = tl;
  const latest = tl.s1[tl.s1.length - 1]!;
  const lastProcessed = [...tl.s1].reverse().find((o) => o.processing_state === "processed");
  const openFlags = flags.filter((f) => f.review_state === "open" || f.review_state === "in_review").length;
  const status = deriveStatus(
    {
      hasAnalysisAoi: true,
      validObservations: tl.validS1.length,
      requiredObservations: REQUIRED_VALID_OBSERVATIONS,
      latestProcessingState: latest.processing_state,
      lastAcquisitionAt: latest.acquired_at,
      outdatedAfterDays: OUTDATED_AFTER_DAYS,
      assessmentAvailable: def.scenario !== "unavailable",
      openFlags,
    },
    now,
  );
  const geoms = geometries(def);
  const limitations: LimitationCode[] = [
    "synthetic_data",
    "los_only",
    "single_geometry",
    "relative_to_reference",
    "coherence_loss_wet_surface",
    "seasonal_snow",
    "no_ground_truth",
    "not_safety_assessment",
  ];
  const synthetic = { verification: "verified" as const, sources: [{ title: "Synthetic demonstration object" }] };
  return {
    id: def.id,
    group_id: null,
    name: def.name,
    type: def.type,
    status,
    status_period: { from: toISODate(tl.t0), to: toISODate(tl.lastS1) },
    status_reason:
      def.scenario === "unavailable"
        ? "latest_inversion_failed"
        : def.scenario === "pending"
          ? "new_acquisition_queued"
          : null,
    location: geoms[0]!,
    freshness: {
      last_acquisition_at: latest.acquired_at,
      last_processed_at: lastProcessed ? addDays(parseISO(lastProcessed.acquired_at), 1).toISOString() : null,
      expected_revisit_days: 12,
      outdated_after_days: OUTDATED_AFTER_DAYS,
    },
    coverage_pct: coveragePct(def),
    valid_observations: tl.validS1.length,
    open_flags: openFlags,
    is_synthetic: true,
    visibility: "public_research",
    org_id: null,
    geometries: geoms,
    info: {
      country: { value: "Fictional (demonstration)", ...synthetic },
      region: { value: "Fictional (demonstration)", ...synthetic },
      operator: { value: "Fictional (demonstration)", ...synthetic },
      operational_status: { value: "Fictional (demonstration)", ...synthetic },
    },
    monitoring: { sensors: ["S1", "S2"], orbit_geometries: [S1_ORBIT] },
    limitations,
  };
}

function registrySiteDetail(r: (typeof REGISTRY_SITES)[number]): SiteDetail {
  const loc: GeometryVersion | null = r.location
    ? {
        id: `${r.id}-loc`,
        version: 1,
        role: "location_point",
        geometry: { type: "Point", coordinates: r.location },
        verification: "provisional",
        method: "Operator disclosure, converted from DMS; not a surveyed boundary",
        sources: r.sources,
      }
    : null;
  const unknown = { value: null, verification: "unverified" as const, sources: [] };
  return {
    id: r.id,
    group_id: r.group_id,
    name: r.name,
    type: "tailings_storage_facility",
    status: "insufficient_data",
    status_period: null,
    status_reason: r.location ? "no_verified_boundary_no_processed_products" : "no_verified_location",
    location: loc,
    freshness: {
      last_acquisition_at: null,
      last_processed_at: null,
      expected_revisit_days: null,
      outdated_after_days: OUTDATED_AFTER_DAYS,
    },
    coverage_pct: null,
    valid_observations: null,
    open_flags: 0,
    is_synthetic: false,
    visibility: "public_research",
    org_id: null,
    geometries: loc ? [loc] : [],
    info: {
      country: { value: "Kazakhstan", verification: "verified", sources: r.sources },
      region: r.region ? { value: r.region, verification: "provisional", sources: r.sources } : unknown,
      operator: unknown,
      operational_status: unknown,
    },
    monitoring: { sensors: [], orbit_geometries: [] },
    limitations: ["unverified_geometry", "no_ground_truth", "not_safety_assessment"],
  };
}

export function buildDataset(nowInput: Date = new Date()): DemoDataset {
  const now = utcMidnight(nowInput);
  const timelines = new Map<string, SiteTimeline>();
  const sites: SiteDetail[] = [];
  const observations: Observation[] = [];
  const flags: AnomalyFlag[] = [];
  const jobs: Job[] = [];
  const reports: Report[] = [];
  for (const def of DEMO_SITES) {
    const tl = buildTimeline(def, now);
    timelines.set(def.id, tl);
    const f = flagsFor(tl, now);
    flags.push(...f);
    sites.push(demoSiteDetail(tl, f, now));
    observations.push(...tl.s1, ...tl.s2);
    jobs.push(...jobsFor(tl));
    reports.push(...reportsFor(tl));
  }
  for (const r of REGISTRY_SITES) sites.push(registrySiteDetail(r));
  jobs.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return { now, sites, observations, flags, jobs, reports, timelines };
}

// ---------------------------------------------------------------- series

function median(v: number[]): number | null {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

const AOI_SAMPLES = (() => {
  const pts: [number, number][] = [];
  for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) pts.push([i * 160, j * 120]);
  return pts;
})();

export function displacementSeries(ds: DemoDataset, siteId: string, point: [number, number] | null): TimeSeries | null {
  const tl = ds.timelines.get(siteId);
  if (!tl) return null;
  const { def } = tl;
  const xy = point ? lngLatToMeters(def.center, point) : null;
  const pointValid = xy ? F.isValid(def, xy[0], xy[1]) : true;
  const rand = mulberry32(hashString(`${siteId}:${xy?.map((v) => Math.round(v / 25)).join(",") ?? "agg"}`));
  const s1 = tl.s1.filter((o) => o.processing_state === "processed" || o.processing_state === "excluded");
  const points: SeriesPoint[] = s1.map((o) => {
    const t = utcMidnight(parseISO(o.acquired_at));
    const valid = o.processing_state === "processed" && !!o.quality?.valid && pointValid;
    let value: number | null = null;
    let sigma: number | null = null;
    if (valid) {
      if (xy) {
        value = F.displacement(def, xy[0], xy[1], t, tl.t0, tl.tChange) + (rand() - 0.5) * 2.4;
        sigma = F.uncertainty(def, xy[0], xy[1]) * 0.4;
      } else {
        const vals = AOI_SAMPLES.filter(([x, y]) => F.onFacility(def, x, y) && F.isValid(def, x, y)).map(([x, y]) =>
          F.displacement(def, x, y, t, tl.t0, tl.tChange),
        );
        value = median(vals);
        sigma = 1.1;
      }
      if (value !== null) value = Math.round(value * 10) / 10;
      if (sigma !== null) sigma = Math.round(sigma * 10) / 10;
    }
    return { t: toISODate(t), value, sigma, valid, observation_id: o.id };
  });
  return {
    site_id: siteId,
    kind: "los_displacement",
    unit: "mm",
    spatial_support: point
      ? { type: "point", lon: point[0], lat: point[1] }
      : { type: "region", geometry_id: `${siteId}-boundary`, statistic: "median" },
    reference: { date: toISODate(tl.t0), area_id: `${siteId}-ref` },
    points,
    provenance: provenance(siteId, "insar.series", toISODate(tl.t0), toISODate(tl.lastS1), tl.validS1.length, ds.now),
    data_as_of: tl.s1[tl.s1.length - 1]!.acquired_at,
    is_synthetic: true,
  };
}

export function opticalSeries(ds: DemoDataset, siteId: string, kind: "water_area" | "ndvi_mean"): TimeSeries | null {
  const tl = ds.timelines.get(siteId);
  if (!tl) return null;
  const { def } = tl;
  const rand = mulberry32(hashString(`${siteId}:${kind}`));
  const points: SeriesPoint[] = tl.s2.map((o) => {
    const t = utcMidnight(parseISO(o.acquired_at));
    const valid = o.processing_state === "processed";
    let value: number | null = null;
    if (valid) {
      if (kind === "water_area") {
        const sc = F.pondScale(def, t, tl.s2t0);
        value =
          Math.round(((Math.PI * def.pond.rx * def.pond.ry * sc * sc) / 1e6) * (1 + (rand() - 0.5) * 0.03) * 1000) /
          1000;
      } else {
        const v = AOI_SAMPLES.map(([x, y]) => F.ndvi(def, x, y, t, tl.s2t0));
        value = Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 1000) / 1000;
      }
    }
    return { t: toISODate(t), value, sigma: null, valid, observation_id: o.id };
  });
  return {
    site_id: siteId,
    kind,
    unit: kind === "water_area" ? "km2" : "index",
    spatial_support: {
      type: "region",
      geometry_id: `${siteId}-aoi`,
      statistic: kind === "water_area" ? "median" : "mean",
    },
    reference: null,
    points,
    provenance: provenance(
      siteId,
      `optical.${kind}`,
      toISODate(tl.s2t0),
      points[points.length - 1]!.t,
      points.filter((p) => p.valid).length,
      ds.now,
    ),
    data_as_of: tl.s2[tl.s2.length - 1]!.acquired_at,
    is_synthetic: true,
  };
}

export function qualityFor(ds: DemoDataset, siteId: string): QualitySummary | null {
  const site = ds.sites.find((s) => s.id === siteId);
  if (!site) return null;
  const tl = ds.timelines.get(siteId);
  if (!tl) {
    return {
      site_id: siteId,
      period: null,
      acquisitions: { available: 0, processed: 0, valid: 0, excluded: 0, failed: 0 },
      required_valid_observations: REQUIRED_VALID_OBSERVATIONS,
      coverage_pct: null,
      coherence: { mean: null, p10: null, threshold: COHERENCE_THRESHOLD },
      notes: [
        { code: site.location ? "no_verified_boundary" : "no_verified_location", severity: "warning" },
        { code: "no_processed_products", severity: "warning" },
      ],
      data_as_of: ds.now.toISOString(),
      is_synthetic: false,
    };
  }
  const cohs = tl.s1
    .flatMap((o) => (o.quality?.coherence_mean != null ? [o.quality.coherence_mean] : []))
    .sort((a, b) => a - b);
  const notes: QualitySummary["notes"] = [{ code: "winter_decorrelation", severity: "info" }];
  if (tl.def.scenario === "unavailable") notes.push({ code: "latest_inversion_failed", severity: "warning" });
  if (tl.def.scenario === "pending") notes.push({ code: "new_acquisition_queued", severity: "info" });
  return {
    site_id: siteId,
    period: { from: toISODate(tl.t0), to: toISODate(tl.lastS1) },
    acquisitions: {
      available: tl.s1.length,
      processed: tl.s1.filter((o) => o.processing_state === "processed").length,
      valid: tl.validS1.length,
      excluded: tl.s1.filter((o) => o.processing_state === "excluded").length,
      failed: tl.s1.filter((o) => o.processing_state === "failed").length,
    },
    required_valid_observations: REQUIRED_VALID_OBSERVATIONS,
    coverage_pct: site.coverage_pct,
    coherence: {
      mean: cohs.length ? Math.round((cohs.reduce((a, b) => a + b, 0) / cohs.length) * 100) / 100 : null,
      p10: cohs.length ? cohs[Math.floor(cohs.length * 0.1)]! : null,
      threshold: COHERENCE_THRESHOLD,
    },
    notes,
    data_as_of: tl.s1[tl.s1.length - 1]!.acquired_at,
    is_synthetic: true,
  };
}

// ---------------------------------------------------------------- layers

export function nearestValid(obs: Observation[], date: string | null): Observation | null {
  const valid = obs.filter((o) => o.processing_state === "processed" && (o.sensor === "S2" || o.quality?.valid));
  if (!valid.length) return null;
  if (!date) return valid[valid.length - 1]!;
  const t = parseISO(date).getTime();
  let best = valid[0]!;
  for (const o of valid)
    if (Math.abs(parseISO(o.acquired_at).getTime() - t) < Math.abs(parseISO(best.acquired_at).getTime() - t)) best = o;
  return best;
}

export function layersFor(ds: DemoDataset, siteId: string, date: string | null): LayerDescriptor[] {
  const site = ds.sites.find((s) => s.id === siteId);
  if (!site) return [];
  const tl = ds.timelines.get(siteId);
  const vectors: LayerDescriptor[] = [];
  const geomFeatures: GeoJSON.Feature[] = site.geometries
    .filter((g) => g.geometry)
    .map((g) => ({
      type: "Feature",
      geometry: g.geometry!,
      properties: { role: g.role, verification: g.verification, id: g.id },
    }));
  const nowIso = toISODate(ds.now);
  const baseProv = provenance(siteId, "aoi", nowIso, nowIso, 0, ds.now);
  vectors.push({
    id: `${siteId}:aoi.boundary`,
    kind: "aoi.boundary",
    group: "vectors",
    render: { type: "geojson", data: { type: "FeatureCollection", features: geomFeatures } },
    legend: { type: "vector", style: "aoi" },
    unit: null,
    time: { mode: "static" },
    quality: { coverage_pct: null },
    provenance: baseProv,
    visibility: site.visibility,
    is_synthetic: site.is_synthetic,
  });
  if (!tl) return vectors;

  const corners = squareCorners(tl.def.center, EXTENT_HALF_M);
  const s1 = nearestValid(tl.s1, date);
  const s2 = nearestValid(tl.s2, date);
  const firstS2 = nearestValid(tl.s2, toISODate(tl.s2t0));
  const t0 = toISODate(tl.t0);
  const last = toISODate(tl.lastS1);
  const img = (kind: LayerKind, params: Record<string, string>): LayerDescriptor["render"] => ({
    type: "image",
    url: `synthetic://${siteId}/${kind}?${new URLSearchParams(params).toString()}`,
    coordinates: corners,
  });
  const validity = img("insar.valid_coverage", {});
  const q = {
    coverage_pct: site.coverage_pct,
    mean_coherence: qualityFor(ds, siteId)?.coherence.mean ?? null,
    valid_observations: tl.validS1.length,
  };
  const L = (
    kind: LayerKind,
    group: LayerDescriptor["group"],
    render: LayerDescriptor["render"],
    legend: LayerDescriptor["legend"],
    unit: string | null,
    time: LayerDescriptor["time"],
    hatch = false,
  ): LayerDescriptor => ({
    id: `${siteId}:${kind}:${time.start ?? ""}:${time.end ?? ""}`,
    kind,
    group,
    render,
    validity: hatch ? validity : null,
    legend,
    unit,
    time,
    quality: q,
    provenance: provenance(siteId, kind, time.start ?? t0, time.end ?? last, tl.validS1.length, ds.now),
    visibility: site.visibility,
    is_synthetic: true,
  });
  const out: LayerDescriptor[] = [];
  if (s2) {
    const d = s2.acquired_at.slice(0, 10);
    const r = toISODate(tl.s2t0);
    out.push(
      L(
        "s2.truecolor",
        "sentinel2",
        img("s2.truecolor", { t: d, r }),
        { type: "rgb", bands: ["B4", "B3", "B2"] },
        "reflectance",
        { mode: "single", start: d, end: d },
      ),
      L(
        "s2.falsecolor",
        "sentinel2",
        img("s2.falsecolor", { t: d, r }),
        { type: "rgb", bands: ["B8", "B4", "B3"] },
        "reflectance",
        { mode: "single", start: d, end: d },
      ),
      L(
        "s2.ndvi",
        "sentinel2",
        img("s2.ndvi", { t: d, r }),
        { type: "continuous", unit: "index", colormap: "greens", domain: [-0.2, 0.6], nodata: false },
        "index",
        { mode: "single", start: d, end: d },
      ),
      L(
        "s2.ndwi",
        "sentinel2",
        img("s2.ndwi", { t: d, r }),
        { type: "continuous", unit: "index", colormap: "blues", domain: [-0.5, 0.8], nodata: false },
        "index",
        { mode: "single", start: d, end: d },
      ),
      L(
        "s2.water_mask",
        "sentinel2",
        img("s2.water_mask", { t: d, r }),
        { type: "categorical", classes: [{ value: "water", label_key: "water", color: "#2f6fb3" }], nodata: false },
        null,
        { mode: "single", start: d, end: d },
      ),
    );
    if (firstS2) {
      const d0 = firstS2.acquired_at.slice(0, 10);
      out.push(
        L(
          "change.surface",
          "analysis",
          img("change.surface", { t0: d0, t: d, r }),
          {
            type: "categorical",
            classes: [
              { value: "water_gain", label_key: "water_gain", color: "#2b5fb3" },
              { value: "water_loss", label_key: "water_loss", color: "#c9642d" },
            ],
            nodata: false,
          },
          null,
          { mode: "pair", start: d0, end: d },
        ),
      );
    }
  }
  if (tl.def.scenario !== "unavailable" && s1) {
    const d = s1.acquired_at.slice(0, 10);
    out.push(
      L(
        "insar.los_velocity",
        "sentinel1",
        img("insar.los_velocity", {}),
        {
          type: "continuous",
          unit: "mm/yr",
          colormap: "vik",
          domain: [-30, 30],
          diverging_center: 0,
          sign_convention: "positive_toward_satellite",
          nodata: true,
        },
        "mm/yr",
        { mode: "interval", start: t0, end: last },
        true,
      ),
      L(
        "insar.los_displacement",
        "sentinel1",
        img("insar.los_displacement", { t: d, t0, tc: toISODate(tl.tChange) }),
        {
          type: "continuous",
          unit: "mm",
          colormap: "vik",
          domain: [-30, 30],
          diverging_center: 0,
          sign_convention: "positive_toward_satellite",
          nodata: true,
        },
        "mm",
        { mode: "interval", start: t0, end: d, reference_date: t0 },
        true,
      ),
      L(
        "insar.velocity_change",
        "analysis",
        img("insar.velocity_change", {}),
        { type: "continuous", unit: "mm/yr", colormap: "roma", domain: [-25, 25], diverging_center: 0, nodata: true },
        "mm/yr",
        { mode: "pair", start: toISODate(addDays(tl.tChange, -90)), end: last },
        true,
      ),
      L(
        "insar.coherence",
        "sentinel1",
        img("insar.coherence", {}),
        { type: "continuous", unit: "ratio", colormap: "batlow", domain: [0, 1], nodata: false },
        "ratio",
        { mode: "interval", start: t0, end: last },
      ),
      L(
        "insar.uncertainty",
        "sentinel1",
        img("insar.uncertainty", {}),
        { type: "continuous", unit: "mm/yr", colormap: "oranges", domain: [0, 8], nodata: true },
        "mm/yr",
        { mode: "interval", start: t0, end: last },
        true,
      ),
    );
    const flags = ds.flags.filter((f) => f.site_id === siteId);
    out.push({
      ...L(
        "anomaly.flags",
        "analysis",
        {
          type: "geojson",
          data: {
            type: "FeatureCollection",
            features: flags.map((f) => ({
              type: "Feature",
              geometry: f.geometry,
              properties: { id: f.id, method: f.method.id, state: f.review_state },
            })),
          },
        },
        { type: "vector", style: "flags" },
        null,
        { mode: "interval", start: toISODate(addDays(tl.tChange, -90)), end: last },
      ),
    });
  }
  return [...out, ...vectors];
}

/** Pixel inspection for synthetic layers (live mode: TiTiler /point). */
export function inspectAt(ds: DemoDataset, siteId: string, lngLat: [number, number]) {
  const tl = ds.timelines.get(siteId);
  if (!tl) return null;
  const [x, y] = lngLatToMeters(tl.def.center, lngLat);
  if (Math.abs(x) > EXTENT_HALF_M || Math.abs(y) > EXTENT_HALF_M) return null;
  const coh = F.coherence(tl.def, x, y);
  const valid = coh >= COHERENCE_THRESHOLD && tl.def.scenario !== "unavailable";
  return {
    lngLat,
    coherence: Math.round(coh * 100) / 100,
    valid,
    velocity: valid ? Math.round(F.velocityMean(tl.def, x, y) * 10) / 10 : null,
    sigma: valid ? Math.round(F.uncertainty(tl.def, x, y) * 10) / 10 : null,
    velocityChange: valid ? Math.round((F.velocityB(tl.def, x, y) - F.velocityA(tl.def, x, y)) * 10) / 10 : null,
    validObservations: valid ? tl.validS1.length : 0,
    totalObservations: tl.s1.length,
    period: { from: toISODate(tl.t0), to: toISODate(tl.lastS1) },
    is_synthetic: true,
  };
}

export type InspectResult = NonNullable<ReturnType<typeof inspectAt>>;
