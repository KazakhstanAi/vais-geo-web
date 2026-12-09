# Experimental Research mode (v0.2-alpha)

The layers in these screenshots are the **real M1.1 research products** for Altyntau: snapshot `m11-0cd16ebeb4be2957`, Sentinel-1C pair from 18 and 30 August 2025, Sentinel-2B scene from 19 August 2025. They are conditionally accepted for research and under scientific review. Measurement quality is unassessed. Wrapped phase is in radians and is not displacement. The dashed circle is a derived 3 km search buffer, not a facility boundary. Images contain modified Copernicus Sentinel data 2025. Captured with `node scripts/screenshots-research.mjs <baseUrl>`.

| File | Shows |
| --- | --- |
| 01-research-default-coherence-roi | Default view: primary SLC coherence over the S2 scene, derived ROI, research banners |
| 02-research-threshold-0.6-over-s2 | Coherence ≥ 0.60 selection (magenta) over Sentinel-2 RGB; 3,347 / 32,941 cells, matching the QC report |
| 03-research-wrapped-phase-point-values | Filtered wrapped phase (cyclic scale), registration diagnostic centres and numerical point inspection across all layers |
| 04-research-s2-rgb-clear-mask-candidates | Sentinel-2 RGB, not-optically-clear cells (hatched) and reference-area candidate boxes (unverified) |
| 05-research-amplitude-unassessed-quality | Uncalibrated SAR amplitude (log stretch), measurement quality mask (unassessed everywhere) and layer metadata |
| 06-research-phase-consistency-vs-coherence | Filtered phase consistency (diagnostic) shown next to, and distinguished from, primary SLC coherence |
| 07-research-metadata-panel | Full side panel: quality, threshold and QC table, support counts, acquisitions, processing provenance, served-file checksums, limitations |
| 08-research-ru-point-values | Russian interface with point values |
| 09-research-light-ndwi-threshold | Light theme: NDWI with a coherence ≥ 0.50 selection |
| 10-demo-mode-unchanged-with-mode-switch | Synthetic demo mode, unchanged apart from the data-mode switch |
| 11-altyntau-site-link-readiness-unchanged | Altyntau object page: readiness gates unchanged, with a link to the experimental layers |
| 12-research-page-experimental-section | Research page section describing the experimental products |
| 13-research-mobile-point-values | Mobile: point values as a bottom sheet |
