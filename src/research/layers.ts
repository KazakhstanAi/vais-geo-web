import type { ColormapId } from "../api/contracts";

/**
 * Display registry for the experimental M1.1 research products.
 *
 * This module is deliberately independent of the synthetic demo adapter: no import from
 * src/api/mock or src/map/synthetic is allowed here (enforced by tests/research.test.ts).
 *
 * `manifestUnits` must equal the `units` string of the manifest item verbatim; the UI shows
 * it unchanged next to the short unit label, so a future bundle with different semantics
 * fails the test instead of being mislabelled.
 */

export type ResearchQuantity =
  | "boa_reflectance_rgb"
  | "ndwi"
  | "scene_classification"
  | "sar_amplitude_uncalibrated"
  | "primary_slc_coherence"
  | "filtered_phase_consistency"
  | "wrapped_phase"
  | "wrapped_phase_unfiltered"
  | "filter_phase_change"
  | "binary_mask"
  | "unassessed_quality"
  | "registration_class";

export type ResearchGroup = "optical" | "sar" | "interferometry" | "masks";

export type ResearchRender =
  | { type: "rgb"; domain: [number, number] }
  | { type: "continuous"; colormap: ColormapId; domain: [number, number]; scale?: "linear" | "log" }
  | { type: "cyclic"; colormap: "phase"; domain: [number, number] }
  | { type: "categorical"; classes: { value: number; color: string; key: SclKey }[] }
  /** Draws a hatch where the mask equals `drawWhere`. */
  | { type: "mask-hatch"; drawWhere: number; color: [number, number, number] }
  /** Solid translucent fill where value == 1 (reference candidate cells). */
  | { type: "mask-fill"; color: [number, number, number] }
  | { type: "vector" };

export type SclKey = "dark" | "vegetation" | "bare" | "water" | "unclassified";

export type ShortUnit = "rad" | "unitless" | "reflectance" | "amplitude_uncal" | "class" | "mask";

export interface ResearchLayerSpec {
  /** Stable UI key (URL, i18n). */
  key: string;
  /** Manifest item id, or null for assets that are not part of the M1.1 manifest. */
  manifestId: string | null;
  file: string;
  group: ResearchGroup;
  quantity: ResearchQuantity;
  manifestUnits: string;
  shortUnit: ShortUnit;
  render: ResearchRender;
  /** Diagnostic layers are never used for statistics or thresholds. */
  diagnostic?: boolean;
  defaultOn?: boolean;
  defaultOpacity?: number;
  /** Decimal places for point inspection. */
  decimals: number;
  sensor: "s1" | "s2" | "s1+s2";
}

export const PHASE_DOMAIN: [number, number] = [-Math.PI, Math.PI];
/** Fixed display stretch stated in the M1.1 QC report (BOA reflectance 0–0.3). */
export const RGB_STRETCH: [number, number] = [0, 0.3];

export const SCL_CLASSES: { value: number; color: string; key: SclKey }[] = [
  { value: 2, color: "#404040", key: "dark" },
  { value: 4, color: "#2e8b3a", key: "vegetation" },
  { value: 5, color: "#d9b56a", key: "bare" },
  { value: 6, color: "#2f6fd0", key: "water" },
  { value: 7, color: "#9a9a9a", key: "unclassified" },
];

export const RESEARCH_LAYERS: ResearchLayerSpec[] = [
  {
    key: "s2_rgb",
    manifestId: "m11-true_color_reflectance",
    file: "true_color_reflectance.tif",
    group: "optical",
    quantity: "boa_reflectance_rgb",
    manifestUnits: "BOA reflectance RGB",
    shortUnit: "reflectance",
    render: { type: "rgb", domain: RGB_STRETCH },
    defaultOn: true,
    decimals: 3,
    sensor: "s2",
  },
  {
    key: "ndwi",
    manifestId: "m11-ndwi",
    file: "ndwi.tif",
    group: "optical",
    quantity: "ndwi",
    manifestUnits: "(green-nir)/(green+nir), not a validated water classification",
    shortUnit: "unitless",
    // diverging around 0; high NDWI drawn at the blue pole
    render: { type: "continuous", colormap: "vik", domain: [0.8, -0.8] },
    decimals: 3,
    sensor: "s2",
  },
  {
    key: "scl",
    manifestId: "m11-optical_scl",
    file: "optical_scl.tif",
    group: "optical",
    quantity: "scene_classification",
    manifestUnits: "Sentinel-2 scene classification",
    shortUnit: "class",
    render: { type: "categorical", classes: SCL_CLASSES },
    decimals: 0,
    sensor: "s2",
  },
  {
    key: "amplitude",
    manifestId: "m11-sar_amplitude",
    file: "sar_amplitude.tif",
    group: "sar",
    quantity: "sar_amplitude_uncalibrated",
    manifestUnits: "uncalibrated ISCE correlation amplitude band",
    shortUnit: "amplitude_uncal",
    // domain is replaced at runtime by the 2nd–98th percentile of the grid (log stretch)
    render: { type: "continuous", colormap: "greys", domain: [0, 1], scale: "log" },
    decimals: 1,
    sensor: "s1",
  },
  {
    key: "coherence",
    manifestId: "m11-coherence",
    file: "coherence.tif",
    group: "interferometry",
    quantity: "primary_slc_coherence",
    manifestUnits: "unitless original SLC correlation estimator",
    shortUnit: "unitless",
    render: { type: "continuous", colormap: "greys", domain: [0, 1] },
    defaultOn: true,
    decimals: 3,
    sensor: "s1",
  },
  {
    key: "phase_consistency",
    manifestId: null,
    file: "filtered_phase_coherence.tif",
    group: "interferometry",
    quantity: "filtered_phase_consistency",
    manifestUnits: "unitless ISCE2 phase-sigma correlation of the Goldstein-filtered interferogram (phsig.cor)",
    shortUnit: "unitless",
    render: { type: "continuous", colormap: "greys", domain: [0, 1] },
    diagnostic: true,
    decimals: 3,
    sensor: "s1",
  },
  {
    key: "phase",
    manifestId: "m11-wrapped_phase_radians",
    file: "wrapped_phase_radians.tif",
    group: "interferometry",
    quantity: "wrapped_phase",
    manifestUnits: "rad",
    shortUnit: "rad",
    render: { type: "cyclic", colormap: "phase", domain: PHASE_DOMAIN },
    decimals: 3,
    sensor: "s1",
  },
  {
    key: "phase_unfiltered",
    manifestId: "m11-unfiltered_wrapped_phase_radians",
    file: "unfiltered_wrapped_phase_radians.tif",
    group: "interferometry",
    quantity: "wrapped_phase_unfiltered",
    manifestUnits: "rad, diagnostic unfiltered wrapped phase",
    shortUnit: "rad",
    render: { type: "cyclic", colormap: "phase", domain: PHASE_DOMAIN },
    diagnostic: true,
    decimals: 3,
    sensor: "s1",
  },
  {
    key: "phase_filter_change",
    manifestId: "m11-filter_phase_change_radians",
    file: "filter_phase_change_radians.tif",
    group: "interferometry",
    quantity: "filter_phase_change",
    manifestUnits: "rad principal filtered-minus-unfiltered phase, not displacement",
    shortUnit: "rad",
    render: { type: "cyclic", colormap: "phase", domain: PHASE_DOMAIN },
    diagnostic: true,
    decimals: 3,
    sensor: "s1",
  },
  {
    key: "roi",
    manifestId: "m11-analysis_roi_mask",
    file: "analysis_roi_mask.tif",
    group: "masks",
    quantity: "binary_mask",
    manifestUnits: "binary derived search ROI",
    shortUnit: "mask",
    render: { type: "vector" },
    defaultOn: true,
    decimals: 0,
    sensor: "s1",
  },
  {
    key: "valid",
    manifestId: "m11-valid_mask",
    file: "valid_mask.tif",
    group: "masks",
    quantity: "binary_mask",
    manifestUnits: "binary geometry and finite data with 2-cell edge guard",
    shortUnit: "mask",
    render: { type: "mask-hatch", drawWhere: 0, color: [176, 167, 192] },
    decimals: 0,
    sensor: "s1",
  },
  {
    key: "optical_clear",
    manifestId: "m11-optical_clear_mask",
    file: "optical_clear_mask.tif",
    group: "masks",
    quantity: "binary_mask",
    manifestUnits: "1=all source SCL 4/5/6; eroded one native 20m cell then MIN aggregated; finite bands",
    shortUnit: "mask",
    render: { type: "mask-hatch", drawWhere: 0, color: [240, 240, 240] },
    decimals: 0,
    sensor: "s2",
  },
  {
    key: "measurement_quality",
    manifestId: "m11-measurement_quality_mask",
    file: "measurement_quality_mask.tif",
    group: "masks",
    quantity: "unassessed_quality",
    manifestUnits: "255=unassessed, never a measurement acceptance mask",
    shortUnit: "class",
    render: { type: "mask-hatch", drawWhere: 255, color: [224, 176, 64] },
    decimals: 0,
    sensor: "s1",
  },
  {
    key: "reference_candidates",
    manifestId: "m11-reference_candidate_mask",
    file: "reference_candidate_mask.tif",
    group: "masks",
    quantity: "binary_mask",
    manifestUnits: "single-pair bare-surface candidates, stability unknown",
    shortUnit: "mask",
    render: { type: "mask-fill", color: [95, 179, 161] },
    decimals: 0,
    sensor: "s1+s2",
  },
  {
    key: "registration_points",
    manifestId: "m11-registration_assessment_points",
    file: "registration_assessment_points.tif",
    group: "masks",
    quantity: "registration_class",
    manifestUnits: "0=unassessed;1=original NCC qualified;2=inconclusive",
    shortUnit: "class",
    render: { type: "vector" },
    decimals: 0,
    sensor: "s1",
  },
];

/** Support masks listed in the metadata panel; they are all ones on this grid. */
export const SUPPORT_MASKS = [
  { key: "geometric", manifestId: "m11-geometric_coverage_mask", file: "geometric_coverage_mask.tif" },
  { key: "finite", manifestId: "m11-finite_data_mask", file: "finite_data_mask.tif" },
] as const;

export const RESEARCH_GROUPS: ResearchGroup[] = ["optical", "sar", "interferometry", "masks"];

/** Quantities that must never appear in Experimental Research mode for this pair. */
export const FORBIDDEN_QUANTITIES = [
  "displacement",
  "velocity",
  "los_displacement",
  "los_velocity",
  "anomaly",
  "anomaly_probability",
  "safety",
] as const;

/** Coherence threshold selection: same estimator and denominator as the QC report. */
export const THRESHOLD_RANGE = { min: 0.2, max: 0.8, step: 0.05, initial: 0.4 } as const;

export const layerByKey = (key: string) => RESEARCH_LAYERS.find((l) => l.key === key);
