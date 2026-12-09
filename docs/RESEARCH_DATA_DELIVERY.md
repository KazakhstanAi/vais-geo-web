# Research data delivery: static assets vs TiTiler

Status: decision for v0.2-alpha (Experimental Research mode), 9 December 2026.
Scope: the M1.1 publication bundle `m11-0cd16ebeb4be2957` (Altyntau, one Sentinel-1 pair and one Sentinel-2 scene).

## The bundle

| Property | Value |
| --- | --- |
| Rasters | 18 of the 19 M1.1 COGs, plus the first-pilot `filtered_phase_coherence.tif` (phsig) |
| Excluded | `filtered_interferogram_complex.tif` (complex64, 0.94 MiB). Its phase is published separately as `wrapped_phase_radians.tif`; there is no display for complex values |
| Grid | 337 × 304 cells, EPSG:4326, ≈ 28 × 31 m, one shared geotransform |
| Encoding | Deflate-compressed COG, 128 × 128 tiles, 2 nearest-neighbour overviews |
| Served size | 19 rasters, 3.61 MiB; 3.76 MiB including metadata (28 files) |
| Largest file | `true_color_reflectance.tif`, 1.25 MiB (3 × float32) |
| Decode cost | 194 ms to decode all 19 rasters at full resolution (geotiff.js 3.0.5, Node 22, single thread) |

## Options

**A. Static assets plus in-browser decoding (chosen).** `scripts/sync-research-bundle.mjs` copies the original COG bytes into `public/research/m11/` and verifies every file against the SHA-256 published in `layer-manifest.json`, `bundle-inventory.json` or the first-pilot `artifacts.json`; it then writes `delivery.json`. Cloudflare Workers Static Assets serves the files from the same origin. The browser decodes them with geotiff.js (MIT) into a lazily loaded chunk of 26 KB gzip, then renders colour-mapped PNGs into MapLibre image sources with nearest-neighbour resampling. Point inspection reads the decoded float32 and uint8 arrays directly.

**B. TiTiler (dynamic tiling).** A Python service (FastAPI + rio-tiler/GDAL) reads COGs with HTTP range requests and returns XYZ tiles and point values on demand.

## Comparison

| Criterion | A. Static + client decode | B. TiTiler |
| --- | --- | --- |
| Infrastructure | None beyond the existing Worker. No new service, no billing | Needs a container host (VPS, Cloud Run, Fly…). Not runnable on Workers. COGs need object storage, and R2 is not enabled on the account |
| Cost | Free tier (static asset requests are free) | A host or compute; R2 or S3 egress |
| Latency | One fetch per layer (0.01–1.25 MiB), cached at the edge; no tile round trips | Many tile requests per view; cold starts on scale-to-zero hosts |
| Numerical fidelity | Exact original float32 values at every cell; the checksums prove the bytes are unchanged | Exact at full resolution; overview levels resample |
| Point inspection | Synchronous, all 17 layers at once, no network | One request per point and layer (or a custom endpoint) |
| Threshold selection | Recomputed locally on the full grid (32,941 ROI cells, < 5 ms); counts match the QC table exactly | Server-side expression per tile; counts need a separate endpoint |
| Reprojection | Image-source corners in EPSG:4326. Over 0.084° of latitude the linear-in-Mercator stretch error is far below one cell | Native Web Mercator tiles |
| Security / access control | Same-origin static files; can sit behind Cloudflare Access with the rest of the site | Separate service to secure |
| Scaling limit | Workers assets limit 25 MiB per file; whole-file download; suitable while a product is ≲ 5 MiB per layer | Large mosaics, many dates, multitemporal stacks |

## Decision

Use **static assets with in-browser decoding** for this bundle. It needs no new infrastructure and no paid services. It serves the original checksum-verified bytes, gives exact point values, and reproduces the QC threshold table cell for cell; this is verified in `tests/research.test.ts`.

## When to move to TiTiler (or the Engine's /tiles)

Reconsider when any of these becomes true:

- one layer exceeds about 5 MiB, or a product area exceeds about 2,000 × 2,000 cells;
- products become time stacks (MintPy or SBAS series, many pairs) or need mosaicking across bursts or frames;
- data must stay private per workspace with signed URLs and per-request authorisation;
- server-side statistics over arbitrary polygons are needed.

At that point the existing Worker route `/tiles/*` (proxied to the Engine, see `docs/GIS_ARCHITECTURE.md`) is the integration point. A TiTiler instance next to the Engine with COGs in R2 or S3 needs explicit approval for the paid infrastructure.

## Updating the bundle

```bash
node scripts/sync-research-bundle.mjs ../vais-ref/central-asia-geoai   # verifies checksums, writes delivery.json
npm test                                                                 # research.test.ts re-checks units, grid, QC counts
```

A changed units string, a new limitation sentence, a new layer or a checksum mismatch fails the sync or the tests. Such a change is never displayed silently.
