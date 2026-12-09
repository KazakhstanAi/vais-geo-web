/**
 * Typed API contracts for VAIS GeoAI /api/v1.
 * STATUS: proposal (docs/API_INTEGRATION.md). The Engine has not published an API yet.
 * Field names follow the Engine platform entities and invariants:
 * UTC timestamps, explicit units, provenance on every derived resource,
 * missing values are null (never 0), anomaly_score is never a probability.
 */

export type ISODateTime = string;
export type ISODate = string;
export type Id = string;
export type Locale = "en" | "ru" | "kk";
export type LocalizedText = Partial<Record<Locale, string>> & { en: string };

export type ObjectType =
  | "tailings_storage_facility"
  | "mine"
  | "quarry"
  | "reservoir"
  | "industrial_facility"
  | "infrastructure_corridor"
  | "agricultural_area";

/** The only allowed monitoring states. There is deliberately no "safe" state. */
export const MONITORING_STATUSES = [
  "flagged_for_review",
  "no_anomaly_detected",
  "insufficient_data",
  "processing_pending",
  "data_outdated",
  "measurement_unavailable",
] as const;
export type MonitoringStatus = (typeof MONITORING_STATUSES)[number];

export type VerificationState = "verified" | "provisional" | "unverified";
export type Visibility = "public_research" | "organization";

export interface SourceRef {
  title: string;
  url?: string;
  page?: string;
  retrieved_at?: ISODate;
  licence?: string;
}

export interface VerifiedField<T> {
  value: T | null;
  verification: VerificationState;
  sources: SourceRef[];
}

export type GeometryRole =
  "location_point" | "facility_boundary" | "analysis_aoi" | "processing_buffer" | "reference_area";

export interface GeometryVersion {
  id: Id;
  version: number;
  role: GeometryRole;
  geometry: GeoJSON.Point | GeoJSON.Polygon | GeoJSON.MultiPolygon | null;
  verification: VerificationState;
  method?: string;
  uncertainty_m?: number | null;
  sources: SourceRef[];
}

export interface Freshness {
  last_acquisition_at: ISODateTime | null;
  last_processed_at: ISODateTime | null;
  expected_revisit_days: number | null;
  outdated_after_days: number;
}

export interface SiteSummary {
  id: Id;
  group_id: Id | null;
  name: LocalizedText;
  type: ObjectType;
  status: MonitoringStatus;
  status_period: { from: ISODate; to: ISODate } | null;
  status_reason: string | null;
  location: GeometryVersion | null;
  freshness: Freshness;
  coverage_pct: number | null;
  valid_observations: number | null;
  open_flags: number;
  is_synthetic: boolean;
  visibility: Visibility;
  org_id: Id | null;
}

export interface OrbitGeometry {
  platform: "S1A" | "S1C" | "S1";
  direction: "ascending" | "descending";
  relative_orbit: number;
  incidence_deg?: number | null;
}

export type LimitationCode =
  | "los_only"
  | "single_geometry"
  | "relative_to_reference"
  | "coherence_loss_wet_surface"
  | "seasonal_snow"
  | "atmospheric_delay"
  | "unverified_geometry"
  | "no_ground_truth"
  | "not_safety_assessment"
  | "synthetic_data";

export interface SiteDetail extends SiteSummary {
  geometries: GeometryVersion[];
  info: {
    country: VerifiedField<string>;
    region: VerifiedField<string>;
    operator: VerifiedField<string>;
    operational_status: VerifiedField<string>;
  };
  monitoring: { sensors: ("S1" | "S2")[]; orbit_geometries: OrbitGeometry[] };
  limitations: LimitationCode[];
}

export type ProcessingState = "discovered" | "queued" | "processing" | "processed" | "failed" | "excluded";

export interface Observation {
  id: Id;
  site_id: Id;
  sensor: "S1" | "S2";
  product_id: string;
  acquired_at: ISODateTime;
  orbit?: OrbitGeometry;
  cloud_cover_pct?: number | null;
  processing_state: ProcessingState;
  exclusion_reason?: string | null;
  quality?: { valid: boolean; coherence_mean?: number | null };
  is_synthetic: boolean;
}

export interface Provenance {
  processing_run_id: Id;
  processor: { name: string; version: string };
  model?: { id: Id; name: string; version: string } | null;
  config_hash: string;
  input_manifest_id: Id;
  reference_area_id?: Id | null;
  acquisitions: { first: ISODate; last: ISODate; count: number };
  created_at: ISODateTime;
}

export type LayerKind =
  | "s2.truecolor"
  | "s2.falsecolor"
  | "s2.ndvi"
  | "s2.ndwi"
  | "s2.mndwi"
  | "s2.water_mask"
  | "change.surface"
  | "s1.amplitude"
  | "insar.los_displacement"
  | "insar.los_velocity"
  | "insar.velocity_change"
  | "insar.coherence"
  | "insar.uncertainty"
  | "insar.valid_coverage"
  | "anomaly.flags"
  | "aoi.boundary"
  | "dem.hillshade";

export type LegendSpec =
  | {
      type: "continuous";
      unit: string;
      colormap: ColormapId;
      domain: [number, number];
      diverging_center?: number;
      sign_convention?: "positive_toward_satellite";
      nodata: boolean;
    }
  | { type: "categorical"; classes: { value: string; label_key: string; color: string }[]; nodata: boolean }
  | { type: "rgb"; bands: string[] }
  | { type: "vector"; style: "aoi" | "flags" };

export type ColormapId = "vik" | "roma" | "batlow" | "blues" | "greens" | "greys" | "oranges" | "phase";

export type LayerRender =
  | { type: "raster"; tiles: string; tile_size: 256 | 512; bounds: [number, number, number, number] }
  | {
      type: "image";
      url: string;
      coordinates: [[number, number], [number, number], [number, number], [number, number]];
    }
  | { type: "geojson"; data: GeoJSON.FeatureCollection };

export interface LayerDescriptor {
  id: Id;
  kind: LayerKind;
  group: "sentinel1" | "sentinel2" | "analysis" | "vectors" | "terrain";
  render: LayerRender;
  validity?: LayerRender | null;
  legend: LegendSpec;
  unit: string | null;
  time: { mode: "single" | "pair" | "interval" | "static"; start?: ISODate; end?: ISODate; reference_date?: ISODate };
  quality: { coverage_pct: number | null; mean_coherence?: number | null; valid_observations?: number | null };
  provenance: Provenance;
  visibility: Visibility;
  is_synthetic: boolean;
}

export type SeriesKind = "los_displacement" | "coherence" | "water_area" | "ndvi_mean";

export interface SeriesPoint {
  t: ISODate;
  value: number | null;
  sigma: number | null;
  valid: boolean;
  observation_id: Id;
}

export interface TimeSeries {
  site_id: Id;
  kind: SeriesKind;
  unit: "mm" | "ratio" | "km2" | "index";
  spatial_support:
    { type: "point"; lon: number; lat: number } | { type: "region"; geometry_id: Id; statistic: "median" | "mean" };
  reference: { date?: ISODate; area_id?: Id } | null;
  points: SeriesPoint[];
  provenance: Provenance;
  data_as_of: ISODateTime;
  is_synthetic: boolean;
}

export type AnomalyMethodId = "statistical_threshold" | "isolation_forest";
export type ReviewState = "open" | "in_review" | "reviewed" | "escalated";

export interface AnalysisWindow {
  from: ISODate;
  to: ISODate;
}

export interface AnomalyFlag {
  id: Id;
  site_id: Id;
  method: { id: AnomalyMethodId; version: string; calibration_flag_rate: number };
  geometry: GeoJSON.Point;
  window: { a: AnalysisWindow; b: AnalysisWindow };
  feature: { name: "los_rate_change_90d"; value: number; unit: "mm/yr" };
  /** Method-relative anomaly score. NOT a probability of anything. */
  anomaly_score: number;
  quality: { coherence_mean: number | null; valid_observations: number; required_observations: number };
  review_state: ReviewState;
  provenance: Provenance;
  is_synthetic: boolean;
}

export interface QualitySummary {
  site_id: Id;
  period: { from: ISODate; to: ISODate } | null;
  acquisitions: { available: number; processed: number; valid: number; excluded: number; failed: number };
  required_valid_observations: number;
  coverage_pct: number | null;
  coherence: { mean: number | null; p10: number | null; threshold: number };
  notes: { code: string; severity: "info" | "warning" }[];
  data_as_of: ISODateTime;
  is_synthetic: boolean;
}

export interface Job {
  id: Id;
  site_id: Id;
  kind: "insar_stack" | "optical_indices" | "assessment" | "report";
  state: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  created_at: ISODateTime;
  updated_at: ISODateTime;
  inputs: number;
  processor: { name: string; version: string };
  error?: { code: string; message: string } | null;
  is_synthetic: boolean;
}

export interface Report {
  id: Id;
  site_id: Id;
  kind: "monitoring_summary" | "timeseries_export" | "flag_review";
  period: { from: ISODate; to: ISODate };
  created_at: ISODateTime;
  format: "csv";
  data_version: Id;
  is_synthetic: boolean;
}

export type Role = "public" | "researcher" | "analyst" | "org_admin" | "platform_admin";
export type Permission =
  | "sites.read_public"
  | "sites.read_org"
  | "data.export"
  | "review.write"
  | "aoi.manage"
  | "org.manage"
  | "api_keys.manage";

export interface Session {
  mode: "demo" | "live";
  user: { id: Id; name: string; email?: string } | null;
  role: Role;
  org: { id: Id; name: string } | null;
  permissions: Permission[];
}

export interface Collection<T> {
  items: T[];
  next_cursor: string | null;
  data_as_of: ISODateTime;
  mode: "live" | "demo";
}
