# API integration

**Status: proposal.** The VAIS GeoAI Engine has no API yet. These contracts let the frontend be built against mocks and serve as a starting point for the Engine's FastAPI/OpenAPI definition. Names follow the Engine's platform entities and invariants (`docs/platform-architecture.md` in `central-asia-geoai`).

## 1. Conventions

- Base path `/api/v1` (same origin via the Worker). JSON, `snake_case` fields, UTF-8.
- Timestamps ISO 8601 UTC with `Z`; dates `YYYY-MM-DD`. Fields distinguish `acquired_at`, `processed_at`, `valid_from/valid_to`.
- Geometry: GeoJSON, WGS84 (`EPSG:4326`), lon/lat order; `geometry: null` allowed and meaningful.
- Units explicit in field names or `unit` properties (`mm`, `mm/yr`, `dB`, `ratio`, `km2`).
- Every derived resource carries `provenance`. Every collection response carries `data_as_of`.
- Missing values are `null`, never `0` or `NaN`; series keep gaps.
- `anomaly_score` is never called or derived into a probability.
- Pagination: cursor (`?cursor=&limit=`); filtering via explicit query params.
- Errors: RFC 9457 problem details `{type, title, status, detail, code}`.
- Versioning: breaking changes → `/api/v2`; additive changes allowed in v1.

## 2. Endpoints

| Method & path | Purpose | Auth |
| --- | --- | --- |
| `GET /sites` | List monitored objects visible to the caller (`?type=&status=&org=`) | public demo / user |
| `GET /sites/{id}` | Object detail incl. geometry versions and verification | same |
| `GET /sites/{id}/observations` | Acquisitions (S1/S2) with processing state (`?sensor=&from=&to=`) | same |
| `GET /sites/{id}/layers` | Layer descriptors available for the site (`?time=`) | same |
| `GET /sites/{id}/timeseries` | Aggregate or point series (`?kind=los_displacement&point=lon,lat` or `&region=aoi_id`) | same |
| `GET /sites/{id}/anomalies` | Assessments and flags (`?method=&from=&to=`) | same |
| `GET /sites/{id}/quality` | Coverage, coherence, valid observations, QC notes | same |
| `GET /sites/{id}/reports` | Generated reports (links are short-lived signed URLs) | user |
| `GET /jobs/{id}` | Processing job status | user |
| `GET /meta/status-vocabulary` | Machine-readable statuses + localized labels (optional) | public |
| `GET /research/datasets`, `/research/models`, `/research/experiments` | Dataset versions, model cards, published results | public subset / researcher |
| *Web-platform owned* | | |
| `GET/POST /reviews?flag_id=`, `POST /reviews/{flag_id}/notes`, `POST /reviews/{flag_id}/decision` | Review workflow | analyst |
| `GET/POST/PATCH /aois` | Requested AOIs (validated server-side) | org admin |
| `GET /me`, `GET /orgs/{id}/members` | Identity, roles | user |

## 3. TypeScript contracts (`app/api/contracts.ts`)

```ts
export type ISODateTime = string;          // "2025-06-14T05:12:33Z"
export type ISODate = string;              // "2025-06-14"
export type Id = string;

export type ObjectType =
  | "tailings_storage_facility" | "mine" | "quarry" | "reservoir"
  | "industrial_facility" | "infrastructure_corridor" | "agricultural_area";

/** The only allowed monitoring states. Never "safe". */
export type MonitoringStatus =
  | "no_anomaly_detected"     // in available valid observations, for stated period
  | "flagged_for_review"
  | "insufficient_data"
  | "processing_pending"
  | "data_outdated"
  | "measurement_unavailable";

export type VerificationState = "verified" | "provisional" | "unverified";

export interface SourceRef {
  title: string;
  url?: string;
  page?: string;
  retrieved_at?: ISODate;
  licence?: string;
}

export interface VerifiedField<T> {
  value: T | null;                 // null = unknown, rendered "not verified"
  verification: VerificationState;
  sources: SourceRef[];
}

export interface GeometryVersion {
  id: Id;
  version: number;
  role: "location_point" | "facility_boundary" | "analysis_aoi" | "processing_buffer" | "reference_area";
  geometry: GeoJSON.Point | GeoJSON.Polygon | GeoJSON.MultiPolygon | null;
  verification: VerificationState;
  method?: string;                 // "operator disclosure", "digitised on S2 2025-06-12" …
  uncertainty_m?: number | null;
  valid_from?: ISODate | null;
  valid_to?: ISODate | null;
  sources: SourceRef[];
}

export interface Freshness {
  last_acquisition_at: ISODateTime | null;
  last_processed_at: ISODateTime | null;
  expected_revisit_days: number | null;   // per site & sensor, only if verified
  outdated_after_days: number;            // threshold that triggers data_outdated
}

export interface SiteSummary {
  id: Id;
  group_id: Id | null;
  name: Record<"en" | "ru" | "kk", string | null>;
  type: ObjectType;
  status: MonitoringStatus;
  status_period: { from: ISODate; to: ISODate } | null;
  status_reason: string | null;            // machine code, localized client-side
  location: GeometryVersion | null;        // point; may be null
  freshness: Freshness;
  coverage_pct: number | null;
  open_flags: number;
  is_synthetic: boolean;
  visibility: "public_research" | "organization";
}

export interface SiteDetail extends SiteSummary {
  geometries: GeometryVersion[];
  info: {
    country: VerifiedField<string>;
    region: VerifiedField<string>;
    operator: VerifiedField<string>;
    operational_status: VerifiedField<string>;
    commissioning: VerifiedField<string>;
  };
  monitoring: { sensors: ("S1" | "S2")[]; orbit_geometries: OrbitGeometry[] };
  limitations: LimitationCode[];
}

export interface OrbitGeometry {
  platform: "S1A" | "S1B" | "S1C" | "S1";
  direction: "ascending" | "descending";
  relative_orbit: number;
  incidence_deg?: number | null;
  heading_deg?: number | null;
}

export type ProcessingState = "discovered" | "queued" | "processing" | "processed" | "failed" | "excluded";

export interface Observation {
  id: Id;
  sensor: "S1" | "S2";
  product_id: string;              // Copernicus product identifier
  acquired_at: ISODateTime;
  orbit?: OrbitGeometry;
  cloud_cover_pct?: number | null; // S2
  processing_state: ProcessingState;
  exclusion_reason?: string | null;
  quality?: { valid: boolean; coherence_mean?: number | null; notes?: string[] };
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
  | "s2.truecolor" | "s2.falsecolor" | "s2.ndvi" | "s2.ndwi" | "s2.mndwi" | "s2.water_mask"
  | "change.surface" | "s1.amplitude"
  | "insar.los_displacement" | "insar.los_velocity" | "insar.velocity_change"
  | "insar.coherence" | "insar.uncertainty" | "insar.valid_coverage"
  | "anomaly.flags" | "aoi.boundary" | "dem.hillshade" | "dem.terrain";

export interface LayerDescriptor {
  id: Id;                                   // immutable product id
  kind: LayerKind;
  title: Record<"en" | "ru" | "kk", string | null>;
  render:
    | { type: "raster"; tiles: string; tile_size: 256 | 512; min_zoom: number; max_zoom: number; bounds: [number, number, number, number] }
    | { type: "vector"; url: string; format: "geojson" | "pmtiles"; source_layer?: string };
  validity?: { tiles?: string; url?: string };   // hatch/no-data companion
  legend:
    | { type: "continuous"; unit: string; colormap: string; domain: [number, number]; diverging_center?: number;
        sign_convention?: "positive_toward_satellite" | "positive_away_from_satellite"; nodata_label: true }
    | { type: "categorical"; classes: { value: number | string; label_key: string; color: string }[] }
    | { type: "rgb"; bands: string[] };
  unit: string | null;
  time: { mode: "single" | "pair" | "interval" | "static"; start?: ISODate; end?: ISODate; reference_date?: ISODate };
  quality: { coverage_pct: number | null; mean_coherence?: number | null; valid_observations?: number | null };
  provenance: Provenance;
  visibility: "public_research" | "organization";
  is_synthetic: boolean;
}

export type SeriesKind = "los_displacement" | "los_velocity" | "coherence" | "water_area" | "ndvi_mean";

export interface TimeSeries {
  site_id: Id;
  kind: SeriesKind;
  unit: "mm" | "mm/yr" | "ratio" | "km2" | "index";
  spatial_support: { type: "point"; lon: number; lat: number } | { type: "region"; geometry_id: Id; statistic: "median" | "mean" };
  reference: { date?: ISODate; area_id?: Id } | null;
  points: { t: ISODate; value: number | null; sigma: number | null; valid: boolean; observation_id: Id }[];
  provenance: Provenance;
  data_as_of: ISODateTime;
  is_synthetic: boolean;
}

export type AnomalyMethod = "statistical_threshold" | "isolation_forest" | string;

export interface AnomalyFlag {
  id: Id;
  site_id: Id;
  method: { id: AnomalyMethod; version: string; calibration_flag_rate: number };
  geometry: GeoJSON.Point | GeoJSON.Polygon;
  window: { a: { from: ISODate; to: ISODate }; b: { from: ISODate; to: ISODate } };
  feature: { name: "los_rate_change_90d" | string; value: number; unit: string };
  anomaly_score: number;            // method-relative, NOT a probability
  quality: { coherence_mean: number | null; valid_observations: number; required_observations: number };
  review_state: "open" | "in_review" | "reviewed" | "escalated";
  provenance: Provenance;
  is_synthetic: boolean;
}

export interface QualitySummary {
  site_id: Id;
  period: { from: ISODate; to: ISODate };
  acquisitions: { expected: number | null; available: number; processed: number; valid: number; excluded: number };
  coverage_pct: number | null;
  coherence: { mean: number | null; p10: number | null; threshold: number };
  notes: { code: string; severity: "info" | "warning" }[];
  data_as_of: ISODateTime;
}

export type LimitationCode =
  | "los_only" | "single_geometry" | "relative_to_reference" | "coherence_loss_wet_surface"
  | "seasonal_snow" | "atmospheric_delay" | "unverified_geometry" | "no_ground_truth" | "not_safety_assessment";

export interface Job {
  id: Id;
  kind: "insar_stack" | "optical_indices" | "assessment" | "report";
  state: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  progress?: number | null;
  created_at: ISODateTime;
  updated_at: ISODateTime;
  error?: { code: string; message: string } | null;
}

export interface Collection<T> { items: T[]; next_cursor: string | null; data_as_of: ISODateTime; mode: "live" | "demo" }
```

## 4. Status derivation (shared rule, implemented in Engine; frontend only displays)

```text
if no verified analysis AOI or valid_observations < required      → insufficient_data
elif newest acquisition awaits processing                          → processing_pending
elif now − last_acquisition > outdated_after_days                   → data_outdated
elif product required for assessment missing/failed                → measurement_unavailable
elif any open flag in status_period                                → flagged_for_review
else                                                               → no_anomaly_detected
```

The frontend recomputes only `data_outdated` locally (time passes while cached) and shows it if the server status is older.

## 5. Mock data strategy

| Principle | Implementation |
| --- | --- |
| Clearly synthetic | Every fixture has `is_synthetic: true`; collections return `mode: "demo"`; UI shows the demo banner and watermarks |
| Not at real facilities | Demo sites are named "Demo TSF A/B/C" and placed at **fictional coordinates in an empty steppe area**, not at Altyntau/Varvara. Real research sites appear in demo mode only as registry records with their verified fields and `insufficient_data` status — no synthetic measurements attached to real names |
| Deterministic | Seeded generators (`mocks/generators`) produce series with: realistic 12-day cadence with gaps, a seasonal term, noise, one injected rate change (documented as injected), low-coherence winter periods, a failed acquisition |
| Covers every state | Fixtures exist for each of the six statuses, unverified geometry, null geometry, outdated data, API error, empty results |
| Raster mocks | Small synthetic COGs (generated with a script, committed under `mocks/rasters/`, < 2 MB total) served via a local TiTiler container in dev, or pre-rendered PNG tile pyramids for the static demo |
| Same handlers everywhere | MSW handlers used in dev, unit tests, Playwright and the public demo build (`VITE_DATA_MODE=demo`) |
| Contract-checked | Fixtures parsed by Zod schemas in CI; when the Engine publishes OpenAPI, fixtures are validated against it |

Runtime mode is explicit: `VITE_DATA_MODE=demo|live`. Live mode never falls back to mocks silently; if the API is down, the UI shows an outage state.

## 6. Integration sequence with the Engine

1. Agree on this contract (rename fields freely before freeze).
2. Engine implements read-only endpoints from PostGIS + object storage manifests; publishes OpenAPI at `/api/v1/openapi.json`.
3. Frontend switches staging to `live`, runs contract tests, keeps demo build for the public site.
4. Review workflow endpoints (web-platform owned) are added in the same FastAPI app under a separate schema/router, or as a small separate service if the Engine team prefers isolation.
