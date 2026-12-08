# Design system

The GeoAI app is an independent professional GIS workstation that is recognisably part of VAIS Labs. It inherits the **mark, typefaces and palette** of `vaislabs.com` (see [Discovery](DISCOVERY.md#2-brand)) and replaces the site's cinematic, editorial layout with a dense, quiet, instrument-like interface.

Values marked **(verified)** are taken from the `research-portfolio` source. Values marked **(proposed)** are new and need brand sign-off.

## 1. Principles

1. **The map is the canvas.** Chrome is neutral and recessive so scientific colour maps carry meaning without competition.
2. **Brand colour is not data colour.** Amethyst and terracotta mark interaction and identity only; they never encode a measurement or a status.
3. **Density with hierarchy.** 13–14 px base in the workspace, tabular numerals, strict alignment; one primary action per panel.
4. **Uncertainty is first-class.** Quality and freshness indicators sit beside values, not in tooltips only.
5. **No decorative motion.** Transitions ≤ 150 ms, respect `prefers-reduced-motion`; no glow, gradients or illustrations inside the workspace. The cosmic illustration style is allowed only on the public landing hero.

## 2. Brand assets

- **Mark:** VAIS "V + orbit" SVG (verified), reused as a React component with `currentColor`. Lock-up: mark + "VAIS GeoAI" in Unbounded 500.
- **Product name:** "VAIS GeoAI" (EN/RU identical). Subtitle: "Satellite monitoring & geospatial intelligence" / "Спутниковый мониторинг и геопространственная аналитика".
- **Favicon:** the mark on `#100b1d` (dark) — reuse `research-portfolio/public/favicon.svg` pattern.

## 3. Colour tokens

### Brand and neutral (CSS custom properties, consumed by Tailwind v4 `@theme`)

| Token | Dark (default for workspace) | Light | Source |
| --- | --- | --- | --- |
| `--bg` | `#100b1d` | `#f5f3ec` | verified |
| `--surface` | `#191225` | `#ffffff` (proposed) | verified / proposed |
| `--surface-2` | `#221a31` (proposed) | `#eeebe2` (proposed) | proposed |
| `--fg` | `#f2edf9` | `#24241f` | verified |
| `--muted` | `#b0a7c0` | `#65645d` | verified |
| `--line` | `#3b2e4c` | `#d4d1c7` | verified |
| `--accent` (VAIS) | `#c3a8ff` amethyst | `#7050b5` | verified (`#7050b5` is the portfolio's enterprise/violet accent) |
| `--accent-geo` | `#e3866b` (proposed lighter terracotta, ≥ 4.5:1 on `--bg`) | `#a34630` | light verified, dark proposed |
| `--focus` | `#c3a8ff` 2 px outline + 2 px offset | `#7050b5` | derived |

The map viewport has its own neutral frame (`--map-frame`) and never inherits the violet background behind semi-transparent rasters; transparent pixels must show the basemap, not purple.

### Status tokens (UI only; never used for raster values)

Status uses **colour + icon + label** together. Green is deliberately not used for "no anomaly" to avoid implying safety.

| Status | Token | Dark | Light | Icon | Fill |
| --- | --- | --- | --- | --- | --- |
| No anomaly detected in valid observations | `--st-clear` | `#9fb3c8` slate | `#4a5d70` | circle-dot | solid |
| Flagged for review | `--st-flag` | `#f2b84b` amber | `#9a6400` | triangle-alert | solid |
| Insufficient data | `--st-insufficient` | `#8e879b` | `#77736a` | circle-dashed | diagonal hatch |
| Processing pending | `--st-pending` | `#8fb8ff` | `#2f5fb3` | clock | outline |
| Data outdated | `--st-outdated` | `#c9a27e` | `#7d5a3a` | history | outline + hatch |
| Measurement unavailable | `--st-unavailable` | `#6f6880` | `#9a978d` | circle-slash | dashed outline |

All pairs to be validated with the contrast checker in CI (text ≥ 4.5:1; non-text ≥ 3:1).

### Scientific colour maps

Defined in [Data visualisation rules](DATA_VISUALIZATION_RULES.md#colour-maps): perceptually uniform, colour-vision-safe maps (Crameri *vik*/*roma* style diverging, *batlow*/*cividis* style sequential). Colour maps are identical in both themes; only the legend chrome changes.

## 4. Typography

| Role | Font | Size / line | Weight | Use |
| --- | --- | --- | --- | --- |
| Display | Unbounded Variable | 40–64 / 1.1 | 400 | Landing headings only |
| H1 (app) | Unbounded Variable | 22 / 1.3 | 500 | Page titles |
| H2 | Golos Text Variable | 17 / 1.4 | 600 | Panel titles |
| Body | Golos Text | 14 / 1.5 | 400 | Workspace default |
| Dense | Golos Text | 13 / 1.4 | 400 | Tables, layer list |
| Caption | Golos Text | 12 / 1.4 | 400 | Legends, provenance |
| Numeric | Golos Text, `font-variant-numeric: tabular-nums` | inherits | 500 | Values, coordinates |
| Mono | `ui-monospace` stack | 12 | 400 | IDs, hashes, manifest refs |

Fonts self-hosted via `@fontsource-variable/*` (same as the portfolio). Cyrillic and Kazakh-specific letters (ә ғ қ ң ө ұ ү һ і) must be covered — both families include Cyrillic Extended; verify in the font subset at build.

## 5. Spacing, shape, elevation

- 4 px base grid; panel padding 12/16 px; workspace gutters 8 px.
- Radius: 4 px controls, 6 px panels, 0 px map edges.
- Elevation: borders (`--line`) instead of shadows; one shadow level for floating map controls.
- Hit target ≥ 32 px desktop, ≥ 44 px touch.

## 6. Layout grid

- Workspace: left rail 56 px (icons) → left panel 300 px (resizable 240–420) → map (fluid) → right panel 380 px (resizable 320–560) → bottom timeline 56 px collapsed / 240 px expanded.
- Public pages: 12-column, max 1200 px, following portfolio rhythm.

## 7. Core components (shadcn-style, owned in repo, built on Radix primitives)

| Group | Components |
| --- | --- |
| Shell | AppShell, TopBar (product switch, site search, demo badge, language, theme, user), NavRail, ResizablePanel, Drawer (mobile) |
| Data display | StatusBadge, FreshnessLabel, QualityMeter, ValueWithUnit, ProvenanceBlock, MetricTile, DataTable (virtualised), EmptyState, ErrorState, SkeletonBlock |
| Map | MapCanvas, LayerList, LayerItem (toggle/opacity/legend/info), Legend (continuous/categorical/status), ScaleBar, CursorCoordinates, CompareSwipe, DrawToolbar, MapAttribution, InspectPopup |
| Time | Timeline (acquisition ticks, ranges, gaps), DateRangePicker (UTC), PairSelector |
| Charts | TimeSeriesChart, HistogramChart, CoverageCalendar, AreaSeriesChart — all with `DEMO` watermark support and gap rendering |
| Review | FlagCard, EvidenceList, ReviewActionBar, AuditTimeline, NoteEditor |
| Feedback | Banner (demo, outage, outdated), Toast, ConfirmDialog |

Each component ships with: light/dark stories, RU/EN strings, loading/empty/error variants, and an axe test.

## 8. Iconography

Lucide (already used in `vais-voice-web`), 16/20 px, 1.5 stroke. Status icons fixed per the table above.

## 9. Voice and terminology

- Use: "flagged for review", "no anomaly detected in N valid observations", "LOS displacement", "relative to reference area", "screening", "inspection priority".
- Avoid: "safe", "stable", "risk-free", "prediction of failure", "real-time", "AI guarantees", "accuracy X%" (unless published by the Engine with protocol).
- Russian equivalents maintained in a glossary file (`src/i18n/glossary.md`) reviewed by a domain specialist; Kazakh glossary added in the localisation phase.
