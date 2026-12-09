/**
 * Exact manifest / QC limitation sentences → localisation codes.
 * Unknown sentences are displayed verbatim (never dropped); tests require every sentence of
 * the served bundle to be mapped so translations stay complete.
 */
export const LIMITATION_CODES = {
  "Wrapped phase is not displacement; no safety inference": "phase_not_displacement",
  "Derived search ROI is not an authoritative TSF boundary": "roi_not_boundary",
  "Finite/geometric support does not establish measurement validity": "support_not_validity",
  "Registration is conditionally assessed; no independent TOPS precision or ground truth": "registration_conditional",
  "Single optical scene and SAR pair do not demonstrate stable reference surfaces": "single_pair_reference",
  "Primary SLC coherence and filtered phase-sigma correlation must not be substituted": "coherence_not_substitutable",
  "Finite valid pixels do not establish phase measurement quality": "finite_not_quality",
  "Geometric mask derives from common burst rectangles projected through DEM/topography": "geometric_mask_dem",
  "Two-cell guard is a conservative edge sensitivity check, not a complete interpolation error model": "edge_guard",
  "Terrain layover/shadow, atmosphere and independent post-correction ESD remain unvalidated": "terrain_atmosphere_esd",
  "Registration point map classifies diagnostic points only; no spatial interpolation of confidence":
    "registration_points_only",
  "Optical SCL is uncertain; cloud edges and thin clouds may remain; optical is not simultaneous with SAR":
    "optical_uncertain",
} as const;

export type LimitationCode = (typeof LIMITATION_CODES)[keyof typeof LIMITATION_CODES];

export function limitationCode(text: string): LimitationCode | null {
  return (LIMITATION_CODES as Record<string, LimitationCode>)[text.trim()] ?? null;
}
