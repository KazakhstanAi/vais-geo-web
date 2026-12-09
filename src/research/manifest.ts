import { z } from "zod";

/**
 * Schema for the M1.1 layer manifest (central-asia-geoai "LayerPage" proposal, local bundle).
 * Only the fields the UI relies on are validated; unknown fields pass through untouched.
 * Any mismatch is a hard error: research data is never shown from an unvalidated manifest.
 */
const Iso = z.string().regex(/^\d{4}-\d{2}-\d{2}T/);

export const ResearchLayerItem = z.looseObject({
  id: z.string().startsWith("m11-"),
  site_id: z.string(),
  asset_id: z.string().length(64),
  download_href: z.null(),
  tile_template: z.null(),
  units: z.string().min(1),
  crs: z.literal("EPSG:4326"),
  nodata: z.number().nullable(),
  quality: z.looseObject({
    status: z.string(),
    reason_codes: z.array(z.string()),
    valid_fraction: z.number().min(0).max(1).nullable(),
  }),
  provenance: z.looseObject({
    geometry_version: z.string(),
    source_ids: z.array(z.string()).min(1),
    processing_run_id: z.string(),
    processing_version: z.string(),
    dataset_version: z.string(),
    sensing_at: Iso.nullable(),
    source_published_at: Iso.nullable(),
    analysis_at: Iso,
  }),
  local_asset: z.looseObject({
    sha256: z.string().length(64),
    bytes: z.number().int().positive(),
    nodata_encoding: z.union([z.number(), z.string(), z.null()]),
    cog_layout: z.literal("COG"),
    overview_resampling: z.string(),
  }),
  bundle_asset_href: z.string().regex(/^[\w.-]+\.tif$/),
  experimental: z.literal(true),
  review_status: z.string(),
  shape: z.tuple([z.number().int(), z.number().int()]),
  geotransform: z.tuple([z.number(), z.number(), z.number(), z.number(), z.number(), z.number()]),
  sensing_interval: z.tuple([Iso, Iso]).nullable(),
  quality_fraction_scope: z.string(),
});
export type ResearchLayerItem = z.infer<typeof ResearchLayerItem>;

export const ResearchAcquisition = z.looseObject({
  id: z.string(),
  name: z.string(),
  sensor: z.string(),
  sensing_start: Iso,
  sensing_stop: Iso,
  platform: z.string(),
  relative_orbit: z.number(),
  orbit_direction: z.string().nullable(),
  polarisation: z.string().nullable(),
  operational_mode: z.string(),
  product_type: z.string(),
});
export type ResearchAcquisition = z.infer<typeof ResearchAcquisition>;

export const ResearchManifest = z.looseObject({
  snapshot_id: z.string(),
  status: z.string(),
  experimental: z.literal(true),
  review_status: z.string(),
  deployment_status: z.string(),
  acquisitions: z.array(ResearchAcquisition).min(2),
  limitations: z.array(z.string()).min(1),
  provenance_receipt: z.looseObject({ code: z.record(z.string(), z.string()) }),
  items: z.array(ResearchLayerItem).min(1),
});
export type ResearchManifest = z.infer<typeof ResearchManifest>;

export const ScientificQc = z.looseObject({
  status: z.string(),
  created_at: Iso,
  shape: z.tuple([z.number(), z.number()]),
  roi_cells: z.number().int(),
  geometry_covered_roi_cells: z.number().int(),
  finite_roi_cells: z.number().int(),
  guarded_valid_roi_cells: z.number().int(),
  optical_clear_roi_cells: z.number().int(),
  optical_scl_roi_counts: z.record(z.string(), z.number()),
  threshold_sensitivity: z.array(
    z.object({
      threshold: z.number(),
      qualified_cells: z.number().int(),
      fraction_of_valid: z.number(),
      fraction_of_roi: z.number(),
    }),
  ),
  filter_phase_sensitivity: z.array(
    z.looseObject({
      coherence_threshold: z.number(),
      cells: z.number().int(),
      median_absolute_principal_phase_change_rad: z.number(),
      p95_absolute_principal_phase_change_rad: z.number(),
    }),
  ),
  reference_candidates_count: z.number().int(),
  masks_limitations: z.array(z.string()),
});
export type ScientificQc = z.infer<typeof ScientificQc>;

export const OpticalSource = z.looseObject({
  cdse_product: z.looseObject({
    id: z.string(),
    name: z.string(),
    platform: z.string(),
    cloud_cover_scene_percent: z.number().nullable(),
  }),
  stac_item: z.looseObject({ id: z.string(), collection: z.string() }),
  selection: z.string(),
});
export type OpticalSource = z.infer<typeof OpticalSource>;

export const DeliveryReceipt = z.looseObject({
  snapshot_id: z.string(),
  files: z.array(
    z.looseObject({ path: z.string(), bytes: z.number().int(), sha256: z.string().length(64), origin: z.string() }),
  ),
});
export type DeliveryReceipt = z.infer<typeof DeliveryReceipt>;

export const CoregistrationQc = z.looseObject({
  status: z.string(),
  baseline_catalog: z.record(z.string(), z.string()),
  esd_valid_samples: z.number(),
  esd_candidate_pixels: z.number(),
  applied_timing_correction_s: z.number(),
  applied_range_correction_m: z.number(),
});
export type CoregistrationQc = z.infer<typeof CoregistrationQc>;

export const ReferenceCandidates = z.object({
  type: z.literal("FeatureCollection"),
  features: z.array(
    z.looseObject({
      type: z.literal("Feature"),
      id: z.union([z.string(), z.number()]),
      geometry: z.looseObject({
        type: z.literal("Polygon"),
        coordinates: z.array(z.array(z.tuple([z.number(), z.number()]))),
      }),
      properties: z.looseObject({
        cells: z.number(),
        median_coherence: z.number(),
        stability: z.string(),
        reference_applied: z.literal(false),
      }),
    }),
  ),
});

/** Processing parameters read from the pilot topsApp.xml shipped with the bundle. */
export function parseTopsApp(xml: string): {
  rangeLooks: number | null;
  azimuthLooks: number | null;
  swaths: string | null;
  polarization: string | null;
  unwrap: boolean | null;
} {
  const prop = (name: string) => xml.match(new RegExp(`<property name="${name}">([^<]*)<`))?.[1]?.trim() ?? null;
  const num = (v: string | null) => (v !== null && Number.isFinite(Number(v)) ? Number(v) : null);
  const unwrap = prop("do unwrap");
  return {
    rangeLooks: num(prop("range looks")),
    azimuthLooks: num(prop("azimuth looks")),
    swaths: prop("swaths"),
    polarization: prop("polarization"),
    unwrap: unwrap === null ? null : unwrap === "True",
  };
}
