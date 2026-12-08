# Frontend architecture

## 1. Stack decision

| Concern | Choice | Alternatives considered | Justification |
| --- | --- | --- | --- |
| Build | **Vite 8** + `@cloudflare/vite-plugin` | Next.js (OpenNext on Workers) | Same toolchain as `vais-voice-web`; no SSR needed for an authenticated map workspace; Next on Workers adds an adapter layer and server runtime cost without benefit here |
| Routing | **React Router 7 (framework mode, `ssr: false`, `prerender` for public routes)** | TanStack Router, Astro + islands | Public pages get static HTML for SEO; workspace is a SPA; one codebase, one design system. Astro would duplicate components across two apps |
| UI | React 19, TypeScript (strict) | — | Team standard |
| Styling | **Tailwind CSS v4** with CSS-variable tokens (`@theme`) + Radix primitives, components owned in repo | MUI, Mantine | Light dependency; brand tokens map 1:1; accessible primitives without visual lock-in |
| Map | **MapLibre GL JS** (+ `react-map-gl/maplibre` thin wrapper), `pmtiles`, `terra-draw` | OpenLayers, Leaflet | See [GIS architecture](GIS_ARCHITECTURE.md#1-map-engine-decision) |
| Charts | **Apache ECharts 6** (tree-shaken core) | uPlot, Recharts, Plotly | Large time series with LTTB sampling, dataZoom, gaps (`null`), mark areas for windows, error bands, calendar heatmap, SVG/canvas export. uPlot is faster but lacks the analytical components we need |
| Server state | **TanStack Query 5** | SWR, RTK Query | Caching, request cancellation, stale-time per resource, background refresh |
| Client state | **Zustand** (map/workspace store) + URL search params as source of truth for shareable state | Redux, Jotai | Small, no boilerplate; URL holds site/layers/time/viewport |
| Validation | **Zod** (runtime parsing of API responses and imports) | Valibot | Contract enforcement at the boundary; types generated from OpenAPI, Zod schemas checked against them in tests |
| API types | `openapi-typescript` from the FastAPI OpenAPI document | handwritten only | Until the Engine publishes OpenAPI, handwritten types in `src/api/contracts.ts` are the source |
| i18n | **i18next + react-i18next**, ICU plurals, lazy namespaces | Lingui, FormatJS | Mature, namespace splitting, Kazakh plural rules via `Intl.PluralRules` |
| Dates/numbers | `Intl.*` + `date-fns` (UTC helpers) | Day.js, Luxon | Tree-shakable, UTC-explicit |
| Mocks | **MSW 2** (browser + Node) with typed fixtures | json-server | Same handlers in dev, tests, Storybook and public demo |
| Testing | Vitest, Testing Library, Playwright (E2E + visual), axe-core | Cypress | Same as `vais-voice-web` |
| Component workshop | Storybook 9 (optional in M1) or Ladle | — | Visual review of states and themes |
| Worker | **Hono** on Cloudflare Workers | itty-router | Same as `vais-voice-web`; routes `/api`, `/tiles`, `/pmtiles`, headers |

## 2. Repository structure (proposed `KazakhstanAi/vais-geo-web`)

```text
vais-geo-web/
├─ README.md
├─ docs/                         # this planning package
├─ package.json  vite.config.ts  react-router.config.ts  wrangler.jsonc  tsconfig*.json
├─ public/                       # favicon, og image, fonts fallback, robots.txt
├─ app/
│  ├─ root.tsx                   # html shell, theme + locale bootstrapping
│  ├─ routes.ts                  # route table (public + workspace)
│  ├─ routes/
│  │  ├─ public/                 # landing, methodology, use-cases, research/*, limitations, pilot, legal/*
│  │  └─ app/                    # overview, explorer, sites/$siteId/*, analytics/*, review/*, research, settings/*
│  ├─ features/
│  │  ├─ overview/               # MetricTiles, SiteTable, RecentAcquisitions
│  │  ├─ explorer/               # ExplorerPage, ObjectPanel, LayerPanel, InspectPanel, TimelineDock
│  │  ├─ map/                    # MapCanvas, layer registry, style builder, legends, compare, draw, export
│  │  ├─ sites/                  # SiteHeader, tabs, SiteInfo, Provenance
│  │  ├─ analytics/              # deformation, timeseries, anomalies, surface, coverage
│  │  ├─ review/                 # Queue, FlagDetail, EvidenceList, AuditTimeline
│  │  ├─ research/               # MDX content renderers, model cards, dataset versions
│  │  └─ settings/
│  ├─ components/
│  │  ├─ ui/                     # Button, Tabs, Dialog, Tooltip, Select … (Radix + Tailwind)
│  │  ├─ data/                   # StatusBadge, FreshnessLabel, QualityMeter, ValueWithUnit, ProvenanceBlock
│  │  ├─ charts/                 # TimeSeriesChart, Histogram, CoverageCalendar (ECharts wrappers)
│  │  └─ shell/                  # AppShell, TopBar, NavRail, ResizablePanels, DemoBanner
│  ├─ api/
│  │  ├─ contracts.ts            # TypeScript contracts (see API_INTEGRATION.md)
│  │  ├─ schemas.ts              # Zod schemas
│  │  ├─ client.ts               # fetch wrapper: base URL, auth, errors, AbortSignal, envelope parsing
│  │  ├─ queries/                # TanStack Query hooks per resource
│  │  └─ generated/              # openapi-typescript output (when available)
│  ├─ mocks/
│  │  ├─ handlers.ts             # MSW handlers mirroring /api/v1
│  │  ├─ fixtures/               # synthetic sites, series, layers (is_synthetic: true)
│  │  └─ generators/             # deterministic seeded generators (documented)
│  ├─ i18n/{en,ru,kk}/*.json  glossary.md
│  ├─ state/                     # workspace store (zustand) + URL sync
│  ├─ lib/                       # units, dates (UTC), geo helpers, status logic, freshness rules
│  └─ styles/                    # tokens.css (brand), app.css
├─ content/                      # MDX: methodology, limitations, research (en/ru)
├─ worker/
│  ├─ index.ts                   # Hono app: /api proxy, /tiles proxy+cache, /pmtiles, security headers
│  └─ access.ts                  # Cloudflare Access JWT verification
├─ tests/                        # unit/component setup, contract tests
├─ e2e/                          # Playwright journeys + visual snapshots
└─ .github/workflows/            # ci.yml, deploy.yml
```

## 3. Component hierarchy (workspace)

```text
<RootLayout>  theme, locale, QueryClientProvider, MSW bootstrap (demo)
└─ <AppShell>
   ├─ <TopBar>  SiteSearch · DemoBadge · LocaleSwitch · ThemeSwitch · UserMenu
   ├─ <NavRail>
   ├─ <DemoBanner/> <ServiceStatusBanner/>
   └─ <Outlet>
      ├─ ExplorerPage
      │  ├─ <ResizablePanel left>  <ObjectList/> | <LayerPanel> <LayerGroup> <LayerItem> <Legend/> </LayerPanel>
      │  ├─ <MapCanvas>  (lazy)
      │  │   ├─ <BasemapLayers/> <RasterLayer*/> <ValidityHatchLayer*/> <VectorLayer*/> <FlagLayer/>
      │  │   ├─ <MapControls/> <ScaleBar/> <CursorCoordinates/> <Attribution/>
      │  │   ├─ <LegendStack/> <InspectPopup/> <DrawToolbar/> (P) <CompareSwipe/>
      │  ├─ <ResizablePanel right>  <SiteSummary> <QualityCard> <MiniTimeSeries> <AnomalySummary> <LimitationsCard>
      │  └─ <TimelineDock>  <AcquisitionTimeline> <TimeSeriesChart expanded/>
      ├─ OverviewPage   <MetricTiles> <SiteTable> <MiniMap> <CoverageCalendar> <RecentAcquisitions>
      ├─ SitePage       <SiteHeader> <SiteTabs> → tab routes
      ├─ AnalyticsPages
      ├─ ReviewPage     <ReviewQueue> <FlagDetail> <ReviewActionBar> <AuditTimeline>
      └─ SettingsPages
```

## 4. State model

| State | Where | Example |
| --- | --- | --- |
| Shareable view | URL search params (parsed with Zod) | `?site=varvara-tsf-1&layers=insar.los_velocity@0.8,s2.truecolor&t=2025-06-14&v=62.12,52.95,13.2` |
| Workspace UI | Zustand (persisted subset in `localStorage`) | panel widths, collapsed groups, units, coordinate format |
| Server data | TanStack Query cache | sites, observations, layers, series |
| Map instance | Ref inside `MapCanvas`, imperative adapter (`mapController`) | flyTo, add/remove layer — React does not re-render per map frame |

Store changes → style diff applied by a `LayerSync` effect (add/remove/update paint) instead of rebuilding the style.

## 5. Data fetching rules

- Stale times: sites 5 min, observations 5 min, layers 10 min, series 10 min, review queue 30 s.
- Every query receives the `AbortSignal`; switching site cancels in-flight requests for the old site.
- Responses carry `generated_at` and `data_as_of`; UI freshness is computed from `data_as_of`, not from fetch time.
- Errors are typed (`ApiError {status, code, message, retryable}`); 401 → re-auth; 403/404 render the same "no access" state.

## 6. Internationalisation

- Locales `en`, `ru`; `kk` catalogue scaffolded with fallback to `ru` and a visible "translation incomplete" marker in development only.
- Namespaces per feature, lazy loaded; scientific glossary keys shared.
- Numbers via `Intl.NumberFormat(locale)`; units never translated inside numbers ("−12,4 мм/год" vs "−12.4 mm/yr").
- Content pages (methodology, limitations) authored in MDX per locale; a CI check fails if one locale is missing a page.

## 7. Theming

`tokens.css` defines both themes under `[data-theme=dark|light]`; Tailwind v4 maps `--color-*` to them. Theme script in `<head>` avoids flash. Chart and map chrome read tokens at runtime (ECharts theme object built from CSS variables). Scientific colour maps are theme-independent.

## 8. Quality gates

- `tsc --noEmit`, ESLint (incl. `jsx-a11y`), Prettier.
- Unit: status/freshness logic, unit formatting, URL state parsing, Zod schemas vs fixtures.
- Contract: MSW fixtures validated against Zod schemas; when OpenAPI exists, schemas are diffed against it in CI.
- E2E: journeys J1–J6 from [Information architecture](INFORMATION_ARCHITECTURE.md#4-user-journeys) against MSW.
- Visual: Playwright snapshots at 390/768/1440 px, both themes, both locales.
- A11y: axe on every route; keyboard-only run of Explorer.
- Copy lint: CI greps UI catalogues for forbidden terms ("safe", "безопасн", "stable", "стабильн", "real-time", "в реальном времени", "probability of failure"), with an explicit allow-list for legitimate contexts such as "Security settings" / «Настройки безопасности».
