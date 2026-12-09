# VAIS GeoAI — web platform

Satellite monitoring and geospatial intelligence workspace by VAIS Labs. Target domain: `https://geo.vaislabs.com`.

**Status:** M1 foundation and frontend demonstrator. The application runs in **demonstration mode** on clearly labelled synthetic data. It does not depend on the unfinished VAIS GeoAI Engine: the UI talks to a typed adapter interface, implemented in-process by a demo adapter today and by same-origin `/api/v1` later.

**v0.2-alpha:** the Explorer adds a separate **Experimental Research mode** (`/app/explorer?mode=research`). It shows the real M1.1 research products for Altyntau: one Sentinel-1 pair, wrapped phase in radians, primary SLC coherence, SAR amplitude, Sentinel-2 RGB and NDWI, and quality masks. They are conditionally accepted for research and under review; measurement quality is unassessed and no displacement, velocity or anomaly result is shown. The bundle is served as checksum-verified static COGs; see [Research data delivery](docs/RESEARCH_DATA_DELIVERY.md). To update it, run `node scripts/sync-research-bundle.mjs <central-asia-geoai root>`.

> Not a safety assessment, failure forecast or emergency warning system. See [Data visualisation rules](docs/DATA_VISUALIZATION_RULES.md).

## Quick start

Requirements: Node.js ≥ 22.12, npm.

```sh
npm ci
npm run dev            # Vite + local Workers runtime, http://localhost:5173
```

Open `/` (landing) or `/app/overview` (workspace).

| Command                           | What it does                                                                |
| --------------------------------- | --------------------------------------------------------------------------- |
| `npm run dev`                     | Development server with the Worker running in the local Cloudflare runtime  |
| `npm run typecheck`               | TypeScript project build check (app, worker, tooling)                       |
| `npm test`                        | Unit, contract, i18n/copy-lint, worker and component tests (Vitest)         |
| `npm run build`                   | Production build (`dist/client` assets + `dist/vais_geo_web` worker)        |
| `npm run preview`                 | Serve the production build in the local Workers runtime on port 4173        |
| `npm run e2e`                     | Playwright journeys + axe accessibility checks against the production build |
| `npm run format` / `format:check` | Prettier                                                                    |

First E2E run: `npx playwright install chromium`.

**Windows note:** run Vitest from a path whose drive letter is upper-case (`D:\…`, not `d:\…`). A lower-case drive letter loads Vitest twice and every suite fails with “failed to find the current suite”.

### Environment

| Variable                                   | Where         | Default                     | Meaning                                                                                        |
| ------------------------------------------ | ------------- | --------------------------- | ---------------------------------------------------------------------------------------------- |
| `VITE_DATA_MODE`                           | build         | `demo`                      | `demo` = built-in synthetic adapter; `live` = same-origin `/api/v1` (never falls back to demo) |
| `VITE_BASEMAP_LIGHT` / `VITE_BASEMAP_DARK` | build         | OpenFreeMap positron / dark | MapLibre style URLs                                                                            |
| `VITE_APP_VERSION`                         | build         | `0.1.0-dev`                 | Shown in Settings                                                                              |
| `CLOUDFLARE_ENV`                           | build         | —                           | `staging` selects the staging Worker config (`workers.dev`, no custom domain)                  |
| `API_ORIGIN`, `TILES_ORIGIN`               | Worker var    | empty                       | Engine API / TiTiler origins; empty → `/api`, `/tiles` answer 503 problem+json                 |
| `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`         | Worker var    | empty                       | When set, non-public `/api` and `/tiles` require a valid Cloudflare Access JWT                 |
| `ORIGIN_CLIENT_ID`, `ORIGIN_CLIENT_SECRET` | Worker secret | —                           | Access service token for the origin (`.dev.vars` locally, `wrangler secret` remotely)          |

Copy `.env.example` / `.dev.vars.example` for local overrides. Never put secrets in `VITE_*` variables.

## Staging build

```sh
CLOUDFLARE_ENV=staging npx vite build   # PowerShell: $env:CLOUDFLARE_ENV="staging"; npx vite build
npx wrangler deploy --dry-run           # verifies the bundle; deploys nothing
```

The staging Worker is `vais-geo-web-staging` on `workers.dev` with no routes. Deploying it (manual GitHub workflow **Deploy staging**) needs an approved, scoped API token. Production (`geo.vaislabs.com` custom domain) is not automated and must not be deployed without explicit approval: deploying the production config creates the DNS record.

## Structure

```text
src/
  api/          contracts.ts (typed /api/v1 proposal), adapter.ts, httpAdapter.ts, schemas.ts (zod),
                queries.ts (TanStack Query), mock/ (synthetic scenarios, fields, generator, demo adapter)
  pages/        Landing, Overview, Explorer, SiteDetail, Deformation, Optical, Review, Research,
                Acquisitions, Processing, Reports, Settings
  research/     experimental M1.1 products: manifest schemas, layer registry, grid maths, COG decoding
                (no imports from the demo adapter; enforced by tests/research.test.ts)
  map/          MapView (MapLibre), Legend, synthetic raster renderer
  charts/       ECharts wrapper and time-series chart (gaps, ±1σ, windows, DEMO watermark)
  components/   shell, status/freshness/quality/provenance components, timeline, access gate
  i18n/         en.ts, ru.ts (type-checked complete), kk.ts (scaffold)
  lib/          status derivation, dates (UTC), colour maps, geo, CSV
worker/         Cloudflare Worker: same-origin /api and /tiles proxy, Access JWT check, tile cache
tests/          Vitest suites       e2e/   Playwright suites       docs/   plan and implementation notes
```

## Documentation

Screenshots of every page and feature: [docs/screenshots](docs/screenshots/README.md); Experimental Research mode: [docs/screenshots/v0.2-research](docs/screenshots/v0.2-research/README.md). Planning package: [docs/](docs/) — start with [Discovery](docs/DISCOVERY.md) and [Implementation notes](docs/IMPLEMENTATION_NOTES.md) (decisions, deviations, tests, infrastructure requirements, blockers).
