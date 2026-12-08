# GIS architecture

## 1. Map engine decision

| Criterion | MapLibre GL JS | OpenLayers | deck.gl |
| --- | --- | --- | --- |
| Raster tiles with opacity, ordering | ✔ | ✔ | ✔ (TileLayer) |
| Vector tiles / PMTiles | ✔ native + `pmtiles` protocol | ✔ | ✔ (MVTLayer) |
| Client-side reprojection (non-Mercator) | ✗ (Mercator + globe) | **✔ strong** | partial |
| Client COG decoding & pixel values | via custom protocol only | **✔ `ol/source/GeoTIFF`** | via loaders.gl |
| Smooth GPU styling, data-driven styles, 3D terrain | **✔** | basic WebGL | **✔** |
| Dense points (10⁵–10⁶) | good to ~2·10⁵ with vector tiles | WebGL points layer | **best** |
| Ecosystem fit (React, drawing, compare) | good (terra-draw, react-map-gl) | good | overlays on MapLibre |
| Bundle (min+gz) | ~230 KB | ~170 KB tree-shaken | +150–300 KB |

**Decision:** **MapLibre GL JS** as the single map engine. Reasons: GPU rendering and data-driven styling for scientific overlays, 3D terrain, PMTiles, strong React integration, and the heavy raster work (reprojection, colour mapping, pixel query) happens server-side in TiTiler, which removes OpenLayers' main advantage. **deck.gl** is added only if the Engine publishes point clouds above ~200 k points per view (PS/SBAS scatterers), via `@deck.gl/mapbox` interleaved mode. OpenLayers stays the fallback if a future requirement needs on-the-fly reprojection to local projected CRSs in the browser.

## 2. Delivery formats

| Data | Stored as (Engine output) | Served as | Why |
| --- | --- | --- | --- |
| Rasters (velocity, displacement, coherence, uncertainty, indices, masks, DEM) | **Cloud Optimized GeoTIFF**, float32, native UTM CRS, internal overviews, explicit `nodata` | **TiTiler** dynamic XYZ tiles (PNG/WebP) with server-side rescale + colormap; `/point` and `/statistics` for values | No preprocessing per colormap; exact pixel values; never ship full products to browser |
| Sentinel-2 RGB/false colour | COG per scene (clipped to processing AOI) | TiTiler band combination | Cloud-free date picking |
| Facility points, boundaries, AOIs, flags (< 5 MB) | PostGIS | GeoJSON from API | Small, editable, versioned |
| Dense measurement points | PostGIS → **PMTiles** (tippecanoe) on object storage | MapLibre `pmtiles://` range requests through the Worker | No tile server; cacheable; static per run |
| Context basemap (roads, places, borders) | Protomaps/OpenStreetMap PMTiles | Same | Open licence (ODbL attribution) |
| Satellite basemap | Licensed provider tiles or own Sentinel-2 mosaic | XYZ | See §5 |
| Time series | PostGIS / Parquet | JSON from API (per point or aggregate) | Small payloads, chart-ready |

Large original products (SLC, interferograms, L1C/L2A SAFE) never reach the browser or the web API.

## 3. Request flow

```text
MapLibre ── GET geo.vaislabs.com/tiles/cog/{run}/{product}/{z}/{x}/{y}.webp?cmap=vik&range=-40,40
   │
   ▼
Worker /tiles/*  ── checks session/role for product's organisation
   │              ── Cache API: key = full URL (product IDs are immutable → Cache-Control 1 year)
   ▼ (miss)
Cloudflare Tunnel ─► TiTiler (VPS) ─► S3 range reads of COG in object storage
```

- Product URLs contain the immutable `processing_run_id` and `product_id`; reprocessing creates new IDs → no cache invalidation problem.
- Colormap and rescale are a closed allow-list per layer type (prevents cache-busting and misleading stretches).
- Private products: Worker validates access before cache lookup; cache key includes organisation ID.

## 4. Layer catalogue

Every layer is described by a `LayerDescriptor` from the API (see [API integration](API_INTEGRATION.md)). Defaults below are proposals for the Engine contract.

| Layer id | Source | Unit | Colour map | Domain (default) | No-data / invalid | Time semantics |
| --- | --- | --- | --- | --- | --- | --- |
| `s2.truecolor` | S2 L2A B4/B3/B2 | reflectance | RGB, gamma 1.0–1.6 | 0–0.3 | transparent | single date |
| `s2.falsecolor` | S2 B8/B4/B3 | reflectance | RGB | 0–0.4 | transparent | single date |
| `s2.ndvi` | (B8−B4)/(B8+B4) | index | sequential green (cividis-safe alt.) | −0.2–0.9 | hatch + cloud mask | single date |
| `s2.ndwi` | McFeeters (B3−B8)/(B3+B8) | index | sequential blue | −0.5–0.8 | hatch | single date |
| `s2.mndwi` | (B3−B11)/(B3+B11) | index | sequential blue | −0.5–0.8 | hatch | single date |
| `s2.water_mask` | classified | class | categorical: water / not water / cloud | — | cloud class shown | single date |
| `change.surface` | Engine change mask | class | categorical: gain / loss / no change / unknown | — | unknown class | pair (t1,t2) |
| `s1.amplitude` | S1 GRD/SLC σ⁰ | dB | grayscale | −25–0 dB | transparent | single date |
| `insar.los_displacement` | cumulative LOS | mm | **diverging** *vik* | symmetric ±p98 or fixed | hatch | reference date → date |
| `insar.los_velocity` | linear rate | mm·yr⁻¹ | diverging *vik* | ±40 | hatch | interval |
| `insar.velocity_change` | window B − A | mm·yr⁻¹ | diverging *roma* (distinct from velocity) | ±30 | hatch | two intervals |
| `insar.coherence` | temporal/avg coherence | 0–1 | sequential *batlow*/grayscale | 0–1, threshold line | n/a | interval |
| `insar.uncertainty` | 1σ | mm or mm·yr⁻¹ | sequential single-hue | 0–p98 | hatch | interval |
| `insar.valid_coverage` | count/ratio of valid obs | % | sequential | 0–100 | — | interval |
| `anomaly.flags` | Engine assessment | categorical + score | outlined symbols by method; never a heat ramp of "risk" | — | — | assessment window |
| `aoi.*` | registry | — | outline only (dash = unverified) | — | — | geometry version |
| `dem.hillshade` | Copernicus DEM GLO-30 | — | grayscale multiply | — | — | static |
| `dem.terrain` | GLO-30 terrain-RGB via TiTiler | m | 3D terrain (optional) | — | — | static |

## 5. Basemap and licensing

| Option | Licence fit | Cost | Recommendation |
| --- | --- | --- | --- |
| Own Sentinel-2 cloud-free mosaic per site (Copernicus open licence) | Clean, attributable, scientifically traceable | Storage only | **Default inside AOIs** |
| Protomaps / OpenStreetMap vector basemap on own storage | ODbL, attribution | ~free | **Default context layer** |
| MapTiler Satellite / Esri World Imagery | Commercial terms, attribution, usage caps | Paid tier for production | Optional high-res context for pilot, after licence review |
| EOX Sentinel-2 cloudless | 2016 edition CC BY; later editions non-commercial | — | Research/public demo only |

The attribution control always lists all active sources, including Copernicus ("Contains modified Copernicus Sentinel data [year]").

## 6. Missing data versus zero

- TiTiler returns transparent pixels for `nodata`/masked values (`return_mask=true`).
- A companion **validity layer** per product (vectorised low-coherence / no-observation area, or a mask COG) is drawn with a **diagonal hatch pattern** above the basemap and below the data layer, so "no measurement" is visibly different from "0 mm" (which in a diverging map is the neutral midpoint colour).
- Legends always include the hatch swatch: "No valid measurement".
- Point layers: invalid points are not drawn; counts of excluded points are shown in the layer info.

## 7. Time

- Timeline ticks come from `GET /sites/{id}/observations`; each tick knows sensor, orbit, processing state and validity.
- Layers declare `time_mode`: `single`, `pair`, `interval`, `static`. Selecting a date resolves the nearest available product **without silently substituting** — a chip shows "nearest: 2025-06-12 (−2 d)".
- All times UTC; date-only for acquisitions; local time never used for scientific values.

## 8. CRS, units and geometry

- Display: Web Mercator (EPSG:3857), globe view optional at low zoom.
- Storage: Engine native CRS (UTM zones 41N/42N for Kazakhstan sites); TiTiler reprojects.
- Coordinate display: WGS84 lon/lat with configurable decimal/DMS; inputs accept both, axis order labelled.
- Areas: geodesic (turf `area`) client-side for drawn AOIs; authoritative areas come from the API (projected CRS).
- Geometry verification state is rendered: solid outline = verified polygon, dashed = provisional, point-only sites show a point with an uncertainty ring if supplied, never a fabricated polygon.

## 9. Interaction tooling

| Feature | Library | Note |
| --- | --- | --- |
| Drawing/editing AOIs | **terra-draw** (+ MapLibre adapter) | Maintained, framework-agnostic |
| Geometry ops | `@turf/*` (area, bbox, booleanValid, simplify) | Import individually |
| GeoJSON import | browser `File` → size check (≤ 5 MB) → JSON parse in Web Worker → schema & topology validation → preview | Server re-validates |
| Swipe / side-by-side compare | Two synced MapLibre instances, small in-house component | Avoids unmaintained plugin |
| Geocoding | MapTiler or self-hosted Photon (OSM) — not public Nominatim for production | Coordinates input always available |
| Export PNG | `map.getCanvas()` with `preserveDrawingBuffer` toggled on demand + legend/provenance compositing | Server-side report export later |

## 10. Performance budget

- Tile size 512 px, WebP for continuous rasters (PNG where exact categorical colours matter).
- Max 6 raster layers visible at once; hidden layers are removed from the style, not just set invisible.
- `AbortController` on all API calls (TanStack Query signal); MapLibre cancels off-screen tile requests natively.
- Point time series fetched on demand, debounced; series > 2 000 points use ECharts `sampling: 'lttb'`.
- Map and chart chunks lazy-loaded; public pages never load MapLibre (landing uses a static image).
