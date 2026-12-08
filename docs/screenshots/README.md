# Screenshots

Captured 2026-12-08 from the staging deployment `https://vais-geo-web-staging.matazixnet.workers.dev`. **All objects and measurements are synthetic demonstration data**, except the registry records of the real research sites, which carry no measurements.

Regenerate: `node scripts/screenshots.mjs [baseUrl] [outDir]`.

## Public pages

### Product landing — capabilities, method, what the product does not do, use cases, research basis, pilot contact (full page)

![Product landing — capabilities, method, what the product does not do, use cases, research basis, pilot contact (full page)](01-landing.png)

### Public research & methodology page with verified references

![Public research & methodology page with verified references](02-research.png)

## Workspace — monitoring

### Monitoring overview — status tiles, objects table sorted by attention, location map, recent acquisitions, valid-observation calendar

![Monitoring overview — status tiles, objects table sorted by attention, location map, recent acquisitions, valid-observation calendar](03-overview.png)

### Geo Explorer — all objects (demo cluster and real registry sites), no object selected

![Geo Explorer — all objects (demo cluster and real registry sites), no object selected](04-explorer-all-objects.png)

### Geo Explorer — object selected: LOS velocity, no-data hatch, boundaries, flags, quality panel, facility time series, timeline

![Geo Explorer — object selected: LOS velocity, no-data hatch, boundaries, flags, quality panel, facility time series, timeline](05-explorer-object-selected.png)

### Layer manager — true colour + coherence with opacity, layer provenance expanded

![Layer manager — true colour + coherence with opacity, layer provenance expanded](06-explorer-layers-coherence-truecolor-provenance.png)

### Pixel inspection — velocity ± σ, velocity change, coherence vs threshold, valid observations, period

![Pixel inspection — velocity ± σ, velocity change, coherence vs threshold, valid observations, period](07-explorer-pixel-inspection.png)

### Pixel inspection on the pond — explicit “no valid measurement” instead of a value

![Pixel inspection on the pond — explicit “no valid measurement” instead of a value](07b-explorer-inspection-no-valid-measurement.png)

### Expanded timeline with the time series of the inspected point (gaps, ±1σ band, windows A/B)

![Expanded timeline with the time series of the inspected point (gaps, ±1σ band, windows A/B)](08-explorer-point-time-series.png)

### Swipe comparison — LOS velocity (left) vs Sentinel-2 true colour (right), summer scene

![Swipe comparison — LOS velocity (left) vs Sentinel-2 true colour (right), summer scene](09-explorer-compare-swipe.png)

### Timeline date selection — cumulative LOS displacement at an earlier acquisition

![Timeline date selection — cumulative LOS displacement at an earlier acquisition](09b-explorer-timeline-date-displacement.png)

## Object details and statuses

### Object details — overview: status sentence, map, facility series, site information with sources, limitations

![Object details — overview: status sentence, map, facility series, site information with sources, limitations](10-site-overview.png)

### Object details — deformation tab with analysis windows

![Object details — deformation tab with analysis windows](11-site-deformation.png)

### Object details — optical tab: water area and NDVI series

![Object details — optical tab: water area and NDVI series](12-site-optical.png)

### Object details — quality: valid observations, coherence, coverage, notes

![Object details — quality: valid observations, coherence, coverage, notes](13-site-quality.png)

### Object details — anomaly flags table

![Object details — anomaly flags table](14-site-anomalies.png)

### Object details — processing runs and provenance

![Object details — processing runs and provenance](15-site-provenance.png)

### Object details — downloadable reports

![Object details — downloadable reports](16-site-reports.png)

### Status “Data outdated” (last acquisition 62 days ago)

![Status “Data outdated” (last acquisition 62 days ago)](17-site-outdated-demo-tsf-c.png)

### Status “Measurement unavailable” — deformation tab explains why

![Status “Measurement unavailable” — deformation tab explains why](18-site-measurement-unavailable.png)

### Real research site Varvara TSF-1 — registry record only, provisional point with source, no measurements

![Real research site Varvara TSF-1 — registry record only, provisional point with source, no measurements](19-real-site-varvara-registry-only.png)

### Real research site Altyntau — no verified location, nothing invented

![Real research site Altyntau — no verified location, nothing invented](20-real-site-altyntau-no-location.png)

## Analytics, review and data

### Deformation analytics — velocity and velocity-change maps, 3 inspected points, multi-series chart, point table, flag counts

![Deformation analytics — velocity and velocity-change maps, 3 inspected points, multi-series chart, point table, flag counts](21-deformation-analytics-points.png)

### Optical change analytics — true colour, surface-water change pair, water area and NDVI

![Optical change analytics — true colour, surface-water change pair, water area and NDVI](23-optical-analytics.png)

### Anomaly review — queue and flag evidence (score labelled method-relative, not a probability)

![Anomaly review — queue and flag evidence (score labelled method-relative, not a probability)](24-anomaly-review-flag.png)

### Anomaly review — note and investigation request in the audit trail (demo: browser-local)

![Anomaly review — note and investigation request in the audit trail (demo: browser-local)](25-anomaly-review-note-and-audit.png)

### Data acquisition catalogue — S1/S2 incl. excluded and failed acquisitions with reasons

![Data acquisition catalogue — S1/S2 incl. excluded and failed acquisitions with reasons](26-acquisitions.png)

### Processing history — jobs, states, processor versions, errors

![Processing history — jobs, states, processor versions, errors](27-processing.png)

### Reports — CSV summaries with data version and DEMO marking

![Reports — CSV summaries with data version and DEMO marking](28-reports.png)

### Settings — preferences, current session, role/permission matrix, gated organisation features

![Settings — preferences, current session, role/permission matrix, gated organisation features](29-settings.png)

### Research & methodology inside the workspace

![Research & methodology inside the workspace](30-research-in-workspace.png)

## Light theme

### Light theme — landing

![Light theme — landing](40-light-landing.png)

### Light theme — overview

![Light theme — overview](41-light-overview.png)

### Light theme — Geo Explorer

![Light theme — Geo Explorer](42-light-explorer.png)

### Light theme — anomaly review (Isolation Forest flag)

![Light theme — anomaly review (Isolation Forest flag)](43-light-review.png)

## Russian

### Russian — landing

![Russian — landing](44-ru-landing.png)

### Russian — overview

![Russian — overview](45-ru-overview.png)

### Russian — Geo Explorer

![Russian — Geo Explorer](46-ru-explorer.png)

### Russian — real site Varvara TSF-1

![Russian — real site Varvara TSF-1](47-ru-site-varvara.png)

## Mobile

### Mobile — overview

![Mobile — overview](50-mobile-overview.png)

### Mobile — navigation menu

![Mobile — navigation menu](51-mobile-menu.png)

### Mobile — Geo Explorer (legend collapsed, map first)

![Mobile — Geo Explorer (legend collapsed, map first)](52-mobile-explorer.png)

### Mobile — landing

![Mobile — landing](53-mobile-landing.png)
