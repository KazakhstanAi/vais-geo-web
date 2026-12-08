/**
 * Runtime validation at the API boundary (live mode) and contract tests for demo fixtures.
 * Kept deliberately close to contracts.ts; a test asserts fixtures satisfy these schemas.
 */
import { z } from "zod";
import { MONITORING_STATUSES } from "./contracts";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const isoDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z$/);
const source = z.object({ title: z.string(), url: z.string().url().optional() }).passthrough();
const verification = z.enum(["verified", "provisional", "unverified"]);
const geometry = z
  .object({ type: z.enum(["Point", "Polygon", "MultiPolygon"]), coordinates: z.array(z.any()) })
  .nullable();

export const geometryVersionSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  role: z.enum(["location_point", "facility_boundary", "analysis_aoi", "processing_buffer", "reference_area"]),
  geometry,
  verification,
  sources: z.array(source),
});

const provenanceSchema = z.object({
  processing_run_id: z.string(),
  processor: z.object({ name: z.string(), version: z.string() }),
  config_hash: z.string(),
  input_manifest_id: z.string(),
  acquisitions: z.object({ first: isoDate, last: isoDate, count: z.number().int().nonnegative() }),
  created_at: isoDateTime,
});

export const siteSummarySchema = z.object({
  id: z.string(),
  group_id: z.string().nullable(),
  name: z.object({ en: z.string(), ru: z.string().optional(), kk: z.string().optional() }),
  type: z.string(),
  status: z.enum(MONITORING_STATUSES),
  status_period: z.object({ from: isoDate, to: isoDate }).nullable(),
  location: geometryVersionSchema.nullable(),
  freshness: z.object({
    last_acquisition_at: isoDateTime.nullable(),
    last_processed_at: isoDateTime.nullable(),
    expected_revisit_days: z.number().nullable(),
    outdated_after_days: z.number().positive(),
  }),
  coverage_pct: z.number().min(0).max(100).nullable(),
  valid_observations: z.number().int().nullable(),
  open_flags: z.number().int().nonnegative(),
  is_synthetic: z.boolean(),
  visibility: z.enum(["public_research", "organization"]),
});

export const siteDetailSchema = siteSummarySchema.extend({
  geometries: z.array(geometryVersionSchema),
  limitations: z.array(z.string()),
});

export const observationSchema = z.object({
  id: z.string(),
  site_id: z.string(),
  sensor: z.enum(["S1", "S2"]),
  product_id: z.string(),
  acquired_at: isoDateTime,
  processing_state: z.enum(["discovered", "queued", "processing", "processed", "failed", "excluded"]),
  is_synthetic: z.boolean(),
});

export const seriesSchema = z.object({
  site_id: z.string(),
  kind: z.enum(["los_displacement", "coherence", "water_area", "ndvi_mean"]),
  unit: z.enum(["mm", "ratio", "km2", "index"]),
  points: z.array(
    z
      .object({ t: isoDate, value: z.number().nullable(), sigma: z.number().nullable(), valid: z.boolean() })
      // A non-valid observation must not carry a value: missing stays missing.
      .refine((p) => p.valid || p.value === null, "invalid observation carries a value"),
  ),
  provenance: provenanceSchema,
  data_as_of: isoDateTime,
  is_synthetic: z.boolean(),
});

export const anomalyFlagSchema = z.object({
  id: z.string(),
  site_id: z.string(),
  method: z.object({ id: z.string(), version: z.string(), calibration_flag_rate: z.number().min(0).max(1) }),
  anomaly_score: z.number(),
  review_state: z.enum(["open", "in_review", "reviewed", "escalated"]),
  provenance: provenanceSchema,
  is_synthetic: z.boolean(),
});

export const collectionSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    items: z.array(item),
    next_cursor: z.string().nullable(),
    data_as_of: isoDateTime,
    mode: z.enum(["live", "demo"]),
  });
