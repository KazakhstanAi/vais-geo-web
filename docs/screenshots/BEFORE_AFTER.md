# Before / after — UI/UX refinement pass (2026-12-08)

Before: commit `805b7cf` (staging). After: refinement pass, captured from the production build in the local Workers runtime. All objects and measurements are synthetic demonstration data except registry records of real sites, which carry no measurements. Full sets: [before/](before/) and [after/](after/) (43 screenshots each).

## Landing — hero

Authentic Sentinel-2 L2A image (Ekibastuz area, 4 Jul 2025, native 10 m, Copernicus licence) replaces the synthetic hero; caption states it carries no measurements. Removed all-caps eyebrow and arrow-suffixed links; capabilities as a ruled list instead of identical cards; new “From imagery to screening products” strip: one real image + two synthetic products, each labelled.

| Before | After |
| --- | --- |
| ![before](before/01-landing.png) | ![after](after/01-landing.png) |

## Monitoring overview

Panel header bands, stronger outlines, zebra table rows; attention tiles carry a coloured edge; type moved under the object name; new Observation activity (S1 and S2 as separate small multiples, usable vs not usable per week) and Coverage summary (usable S1 in 90 days, mean coherence vs threshold, AOI coverage, last usable S2).

| Before | After |
| --- | --- |
| ![before](before/03-overview.png) | ![after](after/03-overview.png) |

## Geo Explorer

Sentence-case section labels, larger list and legend type, sticky panel header with collapse button, drag/keyboard-resizable side panels (state persisted), chart/table toggle in the summary chart.

| Before | After |
| --- | --- |
| ![before](before/05-explorer-object-selected.png) | ![after](after/05-explorer-object-selected.png) |

## Geo Explorer — light theme

Same hierarchy in the light theme: header bands and outlines separate panels from the page background.

| Before | After |
| --- | --- |
| ![before](before/42-light-explorer.png) | ![after](after/42-light-explorer.png) |

## Real site without location (Altyntau)

Sparse page replaced by an explicit “No map for this object” placeholder and a Data readiness checklist derived only from registry fields — nothing invented, no measurements.

| Before | After |
| --- | --- |
| ![before](before/20-real-site-altyntau-no-location.png) | ![after](after/20-real-site-altyntau-no-location.png) |

## Real site, registry only (Varvara TSF-1)

Provisional operator-disclosed point shown as such in the readiness checklist.

| Before | After |
| --- | --- |
| ![before](before/19-real-site-varvara-registry-only.png) | ![after](after/19-real-site-varvara-registry-only.png) |

## Deformation analytics

Charts follow the dataviz rules: 2 px lines, ringed markers, crosshair tooltip, zero/reference line, legend for multiple series, table view.

| Before | After |
| --- | --- |
| ![before](before/21-deformation-analytics-points.png) | ![after](after/21-deformation-analytics-points.png) |

## Anomaly review

Panel hierarchy and readable evidence block; score still labelled method-relative, not a probability.

| Before | After |
| --- | --- |
| ![before](before/24-anomaly-review-flag.png) | ![after](after/24-anomaly-review-flag.png) |

## Russian — overview

Long Russian labels wrap inside badges, tiles and column headers; recent acquisitions as two-line items; wider navigation.

| Before | After |
| --- | --- |
| ![before](before/45-ru-overview.png) | ![after](after/45-ru-overview.png) |

## Russian — Explorer

Status badges wrap in the object list instead of overflowing.

| Before | After |
| --- | --- |
| ![before](before/46-ru-explorer.png) | ![after](after/46-ru-explorer.png) |

## Mobile — overview

Bottom tab bar (Overview, Map, Review, Menu); objects table becomes labelled blocks; no horizontal overflow.

| Before | After |
| --- | --- |
| ![before](before/50-mobile-overview.png) | ![after](after/50-mobile-overview.png) |

## Mobile — Explorer

Map first at 62 vh, legend collapsed, icon-only map tools, inspection popup as a bottom sheet, readable timeline labels.

| Before | After |
| --- | --- |
| ![before](before/52-mobile-explorer.png) | ![after](after/52-mobile-explorer.png) |
