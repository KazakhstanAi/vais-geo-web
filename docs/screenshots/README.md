# Screenshots

Current screenshots (after the 2026-12-08 refinement pass) are in `after/`; the previous state is in `before/`. **All objects and measurements are synthetic demonstration data**, except the registry records of the real research sites, which carry no measurements.

Regenerate: `node scripts/screenshots.mjs [baseUrl] [outDir]`. Comparison of the UI/UX refinement pass: [BEFORE_AFTER.md](BEFORE_AFTER.md).

## Public pages

### Product landing — capabilities, method, what the product does not do, use cases, research basis, pilot contact (full page)

![Product landing — capabilities, method, what the product does not do, use cases, research basis, pilot contact (full page)](after/01-landing.png)

### Public research & methodology page with verified references

![Public research & methodology page with verified references](after/02-research.png)

## Workspace — monitoring

### Monitoring overview — status tiles, objects table sorted by attention, location map, recent acquisitions, valid-observation calendar

![Monitoring overview — status tiles, objects table sorted by attention, location map, recent acquisitions, valid-observation calendar](after/03-overview.png)

### Geo Explorer — all objects (demo cluster and real registry sites), no object selected

![Geo Explorer — all objects (demo cluster and real registry sites), no object selected](after/04-explorer-all-objects.png)

### Geo Explorer — object selected: LOS velocity, no-data hatch, boundaries, flags, quality panel, facility time series, timeline

![Geo Explorer — object selected: LOS velocity, no-data hatch, boundaries, flags, quality panel, facility time series, timeline](after/05-explorer-object-selected.png)

### Layer manager — true colour + coherence with opacity, layer provenance expanded

![Layer manager — true colour + coherence with opacity, layer provenance expanded](after/06-explorer-layers-coherence-truecolor-provenance.png)

### Pixel inspection — velocity ± σ, velocity change, coherence vs threshold, valid observations, period

![Pixel inspection — velocity ± σ, velocity change, coherence vs threshold, valid observations, period](after/07-explorer-pixel-inspection.png)

### Pixel inspection on the pond — explicit “no valid measurement” instead of a value

![Pixel inspection on the pond — explicit “no valid measurement” instead of a value](after/07b-explorer-inspection-no-valid-measurement.png)

### Expanded timeline with the time series of the inspected point (gaps, ±1σ band, windows A/B)

![Expanded timeline with the time series of the inspected point (gaps, ±1σ band, windows A/B)](after/08-explorer-point-time-series.png)

### Swipe comparison — LOS velocity (left) vs Sentinel-2 true colour (right), summer scene

![Swipe comparison — LOS velocity (left) vs Sentinel-2 true colour (right), summer scene](after/09-explorer-compare-swipe.png)

### Timeline date selection — cumulative LOS displacement at an earlier acquisition

![Timeline date selection — cumulative LOS displacement at an earlier acquisition](after/09b-explorer-timeline-date-displacement.png)

## Object details and statuses

### Object details — overview: status sentence, map, facility series, site information with sources, limitations

![Object details — overview: status sentence, map, facility series, site information with sources, limitations](after/10-site-overview.png)

### Object details — deformation tab with analysis windows

![Object details — deformation tab with analysis windows](after/11-site-deformation.png)

### Object details — optical tab: water area and NDVI series

![Object details — optical tab: water area and NDVI series](after/12-site-optical.png)

### Object details — quality: valid observations, coherence, coverage, notes

![Object details — quality: valid observations, coherence, coverage, notes](after/13-site-quality.png)

### Object details — anomaly flags table

![Object details — anomaly flags table](after/14-site-anomalies.png)

### Object details — processing runs and provenance

![Object details — processing runs and provenance](after/15-site-provenance.png)

### Object details — downloadable reports

![Object details — downloadable reports](after/16-site-reports.png)

### Status “Data outdated” (last acquisition 62 days ago)

![Status “Data outdated” (last acquisition 62 days ago)](after/17-site-outdated-demo-tsf-c.png)

### Status “Measurement unavailable” — deformation tab explains why

![Status “Measurement unavailable” — deformation tab explains why](after/18-site-measurement-unavailable.png)

### Real research site Varvara TSF-1 — registry record only, provisional point with source, no measurements

![Real research site Varvara TSF-1 — registry record only, provisional point with source, no measurements](after/19-real-site-varvara-registry-only.png)

### Real research site Altyntau — no verified location, nothing invented

![Real research site Altyntau — no verified location, nothing invented](after/20-real-site-altyntau-no-location.png)

## Analytics, review and data

### Deformation analytics — velocity and velocity-change maps, 3 inspected points, multi-series chart, point table, flag counts

![Deformation analytics — velocity and velocity-change maps, 3 inspected points, multi-series chart, point table, flag counts](after/21-deformation-analytics-points.png)

### Optical change analytics — true colour, surface-water change pair, water area and NDVI

![Optical change analytics — true colour, surface-water change pair, water area and NDVI](after/23-optical-analytics.png)

### Anomaly review — queue and flag evidence (score labelled method-relative, not a probability)

![Anomaly review — queue and flag evidence (score labelled method-relative, not a probability)](after/24-anomaly-review-flag.png)

### Anomaly review — note and investigation request in the audit trail (demo: browser-local)

![Anomaly review — note and investigation request in the audit trail (demo: browser-local)](after/25-anomaly-review-note-and-audit.png)

### Data acquisition catalogue — S1/S2 incl. excluded and failed acquisitions with reasons

![Data acquisition catalogue — S1/S2 incl. excluded and failed acquisitions with reasons](after/26-acquisitions.png)

### Processing history — jobs, states, processor versions, errors

![Processing history — jobs, states, processor versions, errors](after/27-processing.png)

### Reports — CSV summaries with data version and DEMO marking

![Reports — CSV summaries with data version and DEMO marking](after/28-reports.png)

### Settings — preferences, current session, role/permission matrix, gated organisation features

![Settings — preferences, current session, role/permission matrix, gated organisation features](after/29-settings.png)

### Research & methodology inside the workspace

![Research & methodology inside the workspace](after/30-research-in-workspace.png)

## Light theme

### Light theme — landing

![Light theme — landing](after/40-light-landing.png)

### Light theme — overview

![Light theme — overview](after/41-light-overview.png)

### Light theme — Geo Explorer

![Light theme — Geo Explorer](after/42-light-explorer.png)

### Light theme — anomaly review (Isolation Forest flag)

![Light theme — anomaly review (Isolation Forest flag)](after/43-light-review.png)

## Russian

### Russian — landing

![Russian — landing](after/44-ru-landing.png)

### Russian — overview

![Russian — overview](after/45-ru-overview.png)

### Russian — Geo Explorer

![Russian — Geo Explorer](after/46-ru-explorer.png)

### Russian — real site Varvara TSF-1

![Russian — real site Varvara TSF-1](after/47-ru-site-varvara.png)

## Mobile

### Mobile — overview

![Mobile — overview](after/50-mobile-overview.png)

### Mobile — navigation menu

![Mobile — navigation menu](after/51-mobile-menu.png)

### Mobile — Geo Explorer (legend collapsed, map first)

![Mobile — Geo Explorer (legend collapsed, map first)](after/52-mobile-explorer.png)

### Mobile — landing

![Mobile — landing](after/53-mobile-landing.png)
