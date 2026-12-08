# Implementation roadmap

Durations assume one full-time frontend engineer with part-time design/research review. They are estimates for planning, not commitments. Requirement IDs refer to [Product requirements](PRODUCT_REQUIREMENTS.md).

## Milestones

| # | Milestone | Duration | Outcome | Depends on |
| --- | --- | --- | --- | --- |
| M0 | Plan review | 1 week | This package approved or amended; blockers assigned | — |
| M1 | Foundation | 2 weeks | Repo, CI, Worker on `geo-staging`, design tokens, shell, i18n, themes, MSW, contracts | M0 |
| M2 | Explorer core | 3 weeks | Map, layer manager, legends, hatch no-data, timeline, inspect, compare, URL state (demo data) | M1 |
| M3 | Overview + Object detail | 2 weeks | Overview tiles/table, site tabs, time series charts, quality, provenance | M2 |
| M4 | Public site | 1.5 weeks | Landing, methodology, limitations, research pages (EN/RU), pilot form | M1 |
| M5 | Analytics + Review (read-only) | 2 weeks | Analytics views, review queue and flag detail | M3 |
| M6 | Demo release | 1 week | `geo.vaislabs.com` live in demo mode; accessibility and copy audit passed | M2–M5 |
| M7 | Live integration | 2–3 weeks after Engine API exists | Staging on real Engine data, contract tests, Access in front of `/app` | Engine API, B2, B3 |
| M8 | Pilot features | 3 weeks | Review actions + audit, AOI drawing/import, exports, notifications, org admin | M7 |
| M9 | Kazakh localisation, SaaS readiness | later | `kk` catalogue, quotas/usage tracking, plan limits (no billing) | M8 |

Demo release (M6) ≈ 12 weeks from approval. Live data depends on the Engine's feasibility phase.

## Backlog (MVP → M6)

### M1 Foundation
- [ ] F-01 Create `KazakhstanAi/vais-geo-web` from Vite + React Router template, TS strict, ESLint/Prettier
- [ ] F-02 `wrangler.jsonc` with assets + Hono Worker, staging custom domain, security headers
- [ ] F-03 GitHub Actions: checks, preview versions, staging deploy, production with approval
- [ ] F-04 Tokens (`tokens.css`) for dark/light from verified brand values; Tailwind v4 theme; fonts
- [ ] F-05 AppShell, TopBar, NavRail, ResizablePanels, DemoBanner
- [ ] F-06 i18next setup (en, ru, kk scaffold), locale routing, glossary file
- [ ] F-07 `contracts.ts`, Zod schemas, API client with AbortSignal and problem-details errors
- [ ] F-08 MSW handlers + seeded synthetic generators + fixtures for all six statuses
- [ ] F-09 Data components: StatusBadge, FreshnessLabel, QualityMeter, ValueWithUnit, ProvenanceBlock, Empty/Error states
- [ ] F-10 Copy linter for forbidden terms; axe + Playwright baseline

### M2 Explorer
- [ ] E-01 MapCanvas (lazy), basemap (Protomaps PMTiles + demo S2 mosaic), attribution, scale, cursor coordinates
- [ ] E-02 Layer registry from `LayerDescriptor`, LayerSync diffing, opacity, ordering
- [ ] E-03 Legends (continuous/categorical/RGB) with unit, period, reference, sign convention, hatch swatch
- [ ] E-04 Validity hatch layer; no-data inspect message
- [ ] E-05 Object list with search/filters; fly-to; right panel summary
- [ ] E-06 Timeline dock with acquisition ticks, gaps, nearest-product chip
- [ ] E-07 Inspect popup (TiTiler `/point` in live, fixture lookup in demo) → point time series
- [ ] E-08 Compare swipe (two synced maps)
- [ ] E-09 URL state sync; shareable links
- [ ] E-10 Local TiTiler container + synthetic COG generator script for dev

### M3 Overview & Object detail
- [ ] O-01 Metric tiles, site table (virtualised), mini map, recent acquisitions, coverage calendar
- [ ] D-01 Site header and tabs; VerifiedField rendering ("not verified" with sources)
- [ ] D-02 TimeSeriesChart (gaps, σ band, acquisition markers, windows, DEMO watermark)
- [ ] D-03 Deformation, Optical, Quality, Anomalies, Provenance tabs
- [ ] D-04 Limitations card driven by `LimitationCode`

### M4 Public site
- [ ] W-01 Landing, methodology, use cases, limitations (MDX, EN/RU), prerendered
- [ ] W-02 Research hub using Engine bibliography; results page "none published yet"
- [ ] W-03 Pilot form (Turnstile; storage decision — D1 short-term)
- [ ] W-04 SEO: hreflang, OG image, sitemap; link from `vaislabs.com/projects/geoai`

### M5 Analytics & Review
- [ ] A-01 Deformation analytics (velocity, velocity change windows)
- [ ] A-02 Multi-point time-series inspector
- [ ] A-03 Anomaly distribution: map + histogram, method toggle, agreement styling
- [ ] A-04 Surface (water area, NDVI) and coverage views
- [ ] R-01 Review queue and flag detail (read-only in demo)

### M6 Demo release
- [ ] Q-01 Accessibility audit (keyboard, contrast, screen reader on key flows)
- [ ] Q-02 Scientific copy review by research lead (RU/EN) against [visualisation rules](DATA_VISUALIZATION_RULES.md)
- [ ] Q-03 Performance budget verification
- [ ] Q-04 Production custom domain `geo.vaislabs.com`, Access policy for `/app` if demo should not be public

## Definition of done (every story)

- Works in both themes and both locales; strings in catalogues.
- Loading, empty, error, insufficient-data states implemented.
- Units, period, freshness and provenance visible where data is shown.
- Unit/component tests; axe clean; visual snapshot updated intentionally.
- No forbidden terms; synthetic data labelled.

## Acceptance criteria for the demonstrator (M6)

1. A first-time user finds a site, reads its last observation date and quality, opens a time series and explains the status within 5 minutes (moderated test, 3 participants).
2. Every map layer has legend, unit, period, provenance and quality; missing data is hatched, distinct from zero.
3. All six statuses are reachable in demo data and none is styled as "safe".
4. Real research sites (Altyntau, Varvara) appear only with verified registry fields and `insufficient_data`/unverified-geometry states — no synthetic measurements.
5. Lighthouse: landing perf ≥ 90 / a11y ≥ 95; Explorer first map frame < 2.5 s on reference laptop.
6. Production deploy and rollback demonstrated on staging.

## Open decisions for review

1. Repository name and owner (`KazakhstanAi/vais-geo-web` proposed).
2. Should the Explorer demo be public, or behind Access from day one?
3. Pilot hosting region (EU vs Kazakhstan) and legal opinion on personal data.
4. Who owns the review/AOI endpoints — the Engine FastAPI app or a separate web-platform service?
5. Basemap: open-only (S2 mosaic + OSM) or licensed high-resolution imagery.
6. Dark accent `#e3866b` and light surface values — brand sign-off.
