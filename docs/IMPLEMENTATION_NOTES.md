# Implementation notes — M1 and frontend demonstrator

Date: 2026-12-08. Scope: approved plan, decisions of 2026-12-07 (repository `KazakhstanAi/vais-geo-web`, domain `geo.vaislabs.com`, same-origin `/api` and `/tiles`, verified VAIS branding).

## 1. What was built

| Area | Route | Notes |
| --- | --- | --- |
| Product landing | `/`, `/ru` | Capabilities, method, "what it does not do", use cases, research basis, pilot contact. Hero shows a synthetic product labelled DEMO |
| Research & methodology | `/research`, `/app/research` | Question, first experiment, sites, processing chain, protocol, limitations, 7 references verified in the Engine bibliography; "no results published yet" |
| Monitoring overview | `/app/overview` | Status tiles, object table sorted by attention, location map, recent acquisitions, valid-observation calendar |
| Geo Explorer | `/app/explorer` | Object list + filter, grouped layer manager (toggle, opacity, provenance info), legends with unit/period/sign convention/no-data hatch, timeline (S1/S2, invalid and failed acquisitions visible), pixel inspection, point time series, swipe comparison, PNG export with provenance footer, cursor coordinates (decimal/DMS), state in URL |
| Object details | `/app/sites/:id/:tab` | Overview, Deformation, Optical, Quality, Anomalies, Provenance, Reports. Unknown fields show "not verified" with sources |
| Deformation analytics | `/app/deformation` | LOS velocity and velocity change maps, up to 5 inspected points, multi-series chart with windows A/B, flag counts by method |
| Optical change analytics | `/app/optical` | True colour, surface-water change pair, water area and NDVI series with cloudy scenes as gaps |
| Anomaly review | `/app/review` | Queue with filters, evidence, score labelled "method-relative, not a probability", calibration rate, time series at flag, notes / decision / investigation request with audit trail (demo: browser-local only), CSV export |
| Data acquisition catalogue | `/app/acquisitions` | Filterable S1/S2 catalogue incl. excluded/failed with reasons, CSV export |
| Processing history | `/app/processing` | Jobs by kind/state, processor version, errors |
| Reports | `/app/reports` | CSV monitoring summary / time-series export with data version, limitations and DEMO marking |
| Settings | `/app/settings` | Theme, language, coordinate format, basemap; session and role/permission matrix; organisation/AOI/notification/API sections gated for future private workspaces |

### Demonstration data

- Five fictional objects (Demo TSF A–C, Demo Reservoir D, Demo Quarry E) at fictional steppe coordinates more than 200 km from any real research site. Together they cover all six monitoring statuses.
- Real research sites (Altyntau, Varvara TSF-1, Varvara TSF-2) appear only as registry records: status `insufficient_data`, Varvara points from the Solidcore 2024 disclosure marked *provisional*, Altyntau with **no** location. No synthetic measurement is ever attached to them (enforced by tests).
- Generator is deterministic (seeded) with a schedule relative to "now" so freshness behaves realistically: 12-day S1 cadence, winter decorrelation, excluded/failed acquisitions, a pond with no valid InSAR pixels, an injected rate change in window B for Demo TSF A.
- Everything synthetic carries `is_synthetic: true`; the shell shows a persistent demo banner, charts a DEMO watermark, exports a `DEMO_` prefix and an in-file warning.

### Access control readiness

- `Session` (role, organisation, permissions) comes from the adapter (`/api/v1/me` in live mode). The public demo session has `sites.read_public` and `data.export` only.
- `RequirePermission` gates private features in the UI; the API is the enforcement point (docs/SECURITY.md).
- The Worker verifies Cloudflare Access JWTs (issuer, audience, signature via team JWKS) for non-public `/api` and `/tiles` paths once `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` are set, forwards an Access service token to the origin, strips browser cookies, and only edge-caches tiles under `/tiles/public/`.
- `httpAdapter` maps 403 to 404 so the UI never reveals whether a private object exists.

## 2. Decisions and deviations from the plan

| Plan | Implemented | Reason |
| --- | --- | --- |
| Tailwind CSS v4 | Plain CSS with design tokens (`src/styles/app.css`) | Fewer dependencies; semantic component classes kept the dense GIS layout easier to control. Tokens map 1:1 to the design system and can move into Tailwind `@theme` later |
| i18next | Typed dictionaries (`Dict` type) + `useT()` | Compile-time completeness: a missing Russian key fails `tsc`; plural rules via `Intl.PluralRules`. Kazakh is a scaffold falling back to Russian, hidden from the switcher (`?lang=kk` preview) |
| MSW mock layer | In-process `ApiAdapter` (demo / http) | Same benefits (one contract, swappable) without a service worker; live mode never falls back to demo |
| React Router framework mode with prerender | React Router 8 SPA (library mode), lazy routes | Simpler build on Workers Static Assets. Consequence: public pages are client-rendered (SEO prerender is backlog W-4) |
| ESLint | TypeScript strict + Prettier + copy-lint tests | ESLint not yet configured (backlog) |
| TiTiler for rasters | Demo rasters rendered client-side from synthetic fields into MapLibre image sources; live mode expects XYZ tiles at `/tiles/...` | No backend yet; the layer contract already supports both |
| Crameri colour maps | Hand-sampled approximations of *vik*, *roma*, *batlow* | Replace with the published LUTs before live data (marked in code) |
| Separate tile subdomain | Same-origin `/tiles` via Worker | Approved decision; avoids ACM certificate and CORS |
| Pilot contact form | Link to vaislabs.com contact page | A form needs server-side storage and Turnstile (backlog W-3) |

Other notable choices: MapLibre's web worker is loaded via `setWorkerUrl` (Vite `?url`), so the CSP allows `worker-src 'self' blob:`; the map tracks style readiness itself because `isStyleLoaded()` is false while basemap tiles load; site status is re-evaluated client-side so cached results turn `data_outdated` as time passes.

## 3. Tests

| Suite | Tool | Count | Covers |
| --- | --- | --- | --- |
| Status logic | Vitest | 8 | Derivation order (evidence gaps before screening outcome), outdated correction, six-state vocabulary with no "safe" state |
| Synthetic dataset & contract | Vitest | 11 | Determinism, all statuses present, synthetic marking, distance from real sites, no measurements on real sites, no invented Altyntau geometry, nulls for missing data, no probability fields, zod contract schemas, 404 semantics, request cancellation |
| i18n & copy lint | Vitest | 5 | EN/RU/KK structural parity, forbidden overstated-certainty wording in EN and RU, Russian plurals |
| Library | Vitest | 5 | Colour-map LUTs, CSV escaping/metadata, DEMO prefix, coordinate formats |
| Worker | Vitest | 5 | Static passthrough, 503 problem+json without Engine, Access JWT required when configured, public status endpoint, read-only tiles |
| Components | Vitest + Testing Library | 7 | Status badge icon + text + explanation for all states, Russian localisation |
| E2E | Playwright (production build in local Workers runtime) | 32 | 14 routes without console errors and with demo banner; Explorer journey (select object, legend content, layer toggle, timeline, pixel inspection); real site without measurements; review note + decision audit; RU switch; DEMO_ CSV export; edge 503; axe WCAG 2.2 AA (serious/critical) on 5 pages × 2 themes; mobile menu navigation and no horizontal overflow |

Last local run: 41/41 unit, 32/32 E2E, `tsc -b` clean, staging `wrangler deploy --dry-run` OK. E2E runs serially: the local Workers runtime behind `vite preview` stalls on concurrent large-asset requests (a test-harness limit, not an app defect).

## 4. Performance snapshot (production build, gzip)

| Chunk | Size | Loaded by |
| --- | --- | --- |
| App core (React, router, query, zod, demo generator) | 149 KB | every page |
| i18n dictionaries | 19 KB | every page |
| MapLibre | 297 KB | map pages only (lazy) |
| ECharts (tree-shaken) | 223 KB | chart pages only (lazy) |
| Page chunks | 0.3–7 KB each | per route |

The public landing currently loads ~170 KB gz of JS, above the plan's 80 KB budget. Planned remedies: prerender public routes, split the demo generator and zod out of the core chunk, load dictionaries per locale.

## 5. Infrastructure requirements (need owner approval)

1. **Staging** is live at `https://vais-geo-web-staging.matazixnet.workers.dev` (GitHub Environment `staging`, manual workflow *Deploy staging*). The token stored there should be limited to *Workers Scripts: Edit* on this account and rotated periodically.
2. **Production** `geo.vaislabs.com`: deploying the production config creates the custom-domain DNS record and certificate. Requires explicit approval; no workflow is provided yet.
3. **Cloudflare Access** (Zero Trust free tier) for private workspaces: team domain + application AUD → Worker vars.
4. **Engine API origin** behind Cloudflare Tunnel (`geo-api.vaislabs.com` proposed) → `API_ORIGIN`; TiTiler origin → `TILES_ORIGIN`. Needs DNS-edit permission or dashboard action.
5. **Object storage** for COGs/PMTiles (R2 is not enabled on the account; enabling requires the dashboard).
6. Basemap: OpenFreeMap (free, no key, OSM data) is used for the demo. Production use and any satellite basemap need a licence decision.

## 6. Blockers and open items

| # | Item | Impact |
| --- | --- | --- |
| B1 | No verified geometry for Altyntau; no reviewed polygons for Varvara | Real sites stay registry-only |
| B2 | Engine API and processed products do not exist | Live mode untested against a real backend; contract is a proposal |
| B3 | ~~Staging token / secrets~~ — resolved 2026-12-08: staging deployed to `https://vais-geo-web-staging.matazixnet.workers.dev` (version `f07c61bf`) | — |
| B4 | Data-residency decision for pilot customers | Blocks storing private industrial data |
| B5 | Brand sign-off for proposed tokens (dark GeoAI text tint `#e3866b`, light surfaces, status colours) | Visual only |
| — | Backlog: prerender public pages, pilot form, ESLint, exact Crameri LUTs, AOI drawing/import, server-side review API, Kazakh translation | — |

## 7. UI/UX refinement pass (2026-12-08)

Skills used (installed globally after reading them): `frontend-design` (Anthropic), `web-design-guidelines` (Vercel), `accessibility` (Addy Osmani), `maplibre-cartography` (MapLibre), plus the built-in `dataviz` skill.

| Area | Change |
| --- | --- |
| Landing imagery | Authentic Sentinel-2 L2A true-colour crops (S2B_43UET_20250704, Ekibastuz area) at native 10 m, no upsampling or colour enhancement; licence, source and hashes in `public/images/PROVENANCE.json`; attribution in caption and footer; no measurements overlaid |
| Hierarchy & contrast | New proposed tokens `--surface-head`, `--row-alt`, `--line-strong`, `--muted-2` (dark and light); panel header bands, outlines, zebra tables |
| Typography | Sentence-case section labels (no tracked all-caps), larger Explorer list/legend/secondary text |
| Overview | Observation activity (S1/S2 small multiples, usable vs not usable per week) and Coverage summary; attention tiles; responsive table |
| Charts | 2 px lines, ringed markers, crosshair, zero/reference line, legend only for ≥ 2 series, chart/table toggle on every chart |
| GIS panels | Resizable (pointer and keyboard, `role="separator"`) and collapsible side panels, persisted in preferences; immediate layer toggles (local state mirrored to URL) |
| Empty states | Data readiness checklist for registry sites (derived from registry fields only) and an explicit no-map placeholder |
| Russian layouts | Wrapping badges, tile labels and column headers; two-line recent list; wider navigation |
| Mobile | Bottom tab bar, map-first Explorer, collapsed legend, bottom-sheet inspection, labelled-block tables |

Tests after the pass: 41/41 unit, 38/38 E2E (6 new: readiness, landing imagery and attribution, panel collapse/resize, chart table view, mobile tab bar, mobile table overflow), axe WCAG 2.2 AA clean in both themes. Before/after: [docs/screenshots/BEFORE_AFTER.md](screenshots/BEFORE_AFTER.md).

## 8. v0.2-alpha: experimental scientific data integration (2026-12-09)

**Source.** The M1.1 publication bundle `central-asia-geoai/data/processed/m11-publication`, snapshot `m11-0cd16ebeb4be2957`, status `under_review` / `conditionally_accepted_research_only`. It contains 19 COGs, `layer-manifest.json`, `scientific-qc.json`, optical, ESD and registration metadata, and processing lineage. The handoff archive `Altyntau_InSAR_Results_2026-12-09` holds byte-identical copies.

**What was built.**

- **Experimental Research mode** in the Explorer (`?mode=research`, data-mode switch in the left panel). It is a lazily loaded chunk (`ResearchExplorer`, 26 KB gzip, including the geotiff decoder). The synthetic demo mode is unchanged. Switching modes clears every mode-specific URL parameter. The shell banner and top-bar chip change to "Experimental research", so the "all data synthetic" banner never covers real products.
- **Layers.**
  - Sentinel-2 true colour (BOA reflectance, fixed 0–0.3 stretch), NDWI and SCL.
  - SAR amplitude: uncalibrated, log stretch over the 2nd–98th percentile.
  - Primary SLC coherence.
  - Filtered phase consistency (ISCE2 `phsig.cor`, first-pilot export). It is marked diagnostic and "not coherence".
  - Wrapped phase, filtered and unfiltered, plus the filter-induced phase change. All in radians, on a cyclic scale.
  - Masks: derived ROI outline (dashed, labelled "not a facility boundary"), unsupported cells, not optically clear, measurement quality (unassessed hatch), reference-area candidates (unverified), and the 15 registration diagnostic centres.
- **Controls.**
  - Per-layer opacity; layers and threshold are shareable in the URL (`rl`, `th`).
  - Coherence threshold slider (0.20–0.80) over the same estimator and denominator as the QC report, with a live cross-check against the QC table.
  - Numerical point inspection of every layer at the clicked cell, with row, column and cell size.
  - PNG export with an EXPERIMENTAL footer and Copernicus attribution.
- **Metadata shown.**
  - Manifest units verbatim and a short unit label.
  - Sensing interval or time per layer; acquisitions with SAFE names, orbit and polarisation; temporal and perpendicular baseline.
  - Processing: ISCE2 2.6.5, IW3 VV, 4 × 20 looks, Goldstein 0.5, unwrapping not run.
  - Grid, snapshot, run and QC time; served-file and code-receipt SHA-256.
  - All manifest and mask limitations, localised in EN and RU. Unknown sentences are shown verbatim.
  - A "Not shown for this pair" list: displacement, velocity, anomaly results and safety conclusions.
- **Measurement quality** is "Unassessed" everywhere: the badge, each layer's details and point inspection (code 255). Any other code is reported as unknown, never as accepted. The manifest's `valid_fraction` is labelled "Numerical support" with its scope. An E2E test caught an earlier label, "Quality 100 %", which was corrected.
- **Entry points.** The Altyntau object page links to the research mode; its readiness gates and measurement status are unchanged. The Research page has a new "Experimental products (M1.1)" section.

**Delivery decision.** Static, checksum-verified COGs decoded in the browser instead of TiTiler; see [RESEARCH_DATA_DELIVERY.md](RESEARCH_DATA_DELIVERY.md). `scripts/sync-research-bundle.mjs` copies and verifies 28 files (3.76 MiB) and writes `delivery.json`. `filtered_interferogram_complex.tif` (complex64) is not served. `/research/m11/*` is sent with `X-Robots-Tag: noindex` and a one-hour revalidated cache.

**Separation guarantees** (tests/research.test.ts):

- `src/research/*` and `ResearchExplorer` never import the demo adapter, the generator or the synthetic renderer, and demo code never references research assets.
- The demo registry keeps Altyntau without geometry or measurements.
- Research layer keys, quantities and titles contain no displacement, velocity, anomaly, probability or safety quantity, and no displacement units.

**Tests.**

| Suite | Result |
| --- | --- |
| Vitest | 68, including 27 new research integration tests on the served files |
| Playwright | 50: 11 new research tests on desktop, 1 new mobile test, and axe WCAG 2.2 AA in research mode for both themes |

The research integration tests cover:

- schema validation of the manifest and QC;
- verbatim units for each layer;
- one shared grid for all decoded COGs;
- SAR pair and optical sensing times;
- SHA-256 of the served files;
- topsApp parameters;
- localisation of every limitation;
- phase within [−π, π] and coherence within [0, 1];
- labelling of the amplitude as uncalibrated;
- no displacement units;
- NaN rendered transparent and sampled as null;
- unassessed measurement quality;
- registration classes;
- ROI and support counts;
- all seven QC threshold rows reproduced cell for cell;
- median coherence 0.4373 versus phase consistency 0.9710;
- a closed ROI outline;
- separation of the research and demo modes.

**Open items.**

- Staging is a public `workers.dev` URL. It now serves real research rasters of a named facility (noindex). Put staging behind Cloudflare Access if that is not acceptable.
- The cyclic phase colour map is a hand-sampled approximation, like the other maps.
- The layer manifest is a local proposal: `download_href` and `tile_template` are null and no Engine contract exists yet.
- The bundle is under scientific review; re-sync and re-test when a reviewed version is published.
