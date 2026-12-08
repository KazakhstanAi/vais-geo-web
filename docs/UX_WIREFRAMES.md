# UX wireframes

Low-fidelity, structure only. Widths are for a 1440 px desktop unless noted. `[DEMO]` marks where the demonstration-mode indicator is always visible.

## 1. Geo Explorer — desktop (primary screen)

```text
┌────────────────────────────────────────────────────────────────────────────────────────────────┐
│ ◇ VAIS GeoAI   [⌕ Search sites, places, coordinates  ⌘K]     [DEMO DATA]   EN|RU   ◐   ◯ user │
├──┬──────────────────────┬──────────────────────────────────────────────┬───────────────────────┤
│▣ │ OBJECTS        [≡ ▾] │                                    ┌───────┐ │ VARVARA TSF-1     ✕   │
│◎ │ ⌕ filter…            │                                    │ + − ⊙ │ │ Tailings storage      │
│▤ │ Type ▾ Status ▾ Age ▾│                                    │ ⤢ ⊞   │ │ ▲ Flagged for review  │
│∿ │ ┌──────────────────┐ │             SATELLITE BASEMAP      └───────┘ │ Last S1: 2025-06-14   │
│⚑3│ │▲ Varvara TSF-1   │ │        ┌─────────────┐                       │   (174 days ago) ⏲    │
│✎ │ │  S1 2025-06-14   │ │        │ ░░▒▒▓▓▒░░   │  ← velocity raster   │ Geometry: point only, │
│⚙ │ │○ Varvara TSF-2   │ │        │ ░▒▓██▓▒░ ▲  │    + boundary        │   polygon not verified│
│  │ │◌ Altyntau        │ │        │  ░▒▒▒░░     │    + flag markers    ├───────────────────────┤
│  │ │  insufficient    │ │        └─────────────┘                       │ QUALITY               │
│  │ └──────────────────┘ │                                              │ Valid obs 21/23  ▮▮▮▮▯│
│  │ LAYERS               │                                              │ Mean coherence 0.41   │
│  │ ▾ Base               │  ┌ Legend ─────────────────┐                 │ Coverage of AOI 38 %  │
│  │   ◉ Satellite  ▬▬▬○  │  │ LOS velocity mm·yr⁻¹    │                 ├───────────────────────┤
│  │ ▾ Sentinel-1 InSAR   │  │ −40 ███████████████ +40 │                 │ LOS DISPLACEMENT  ⓘ   │
│  │   ☑ LOS velocity  ⓘ  │  │ ⟵ away  toward sat. ⟶   │                 │  mm ┌──────────────┐  │
│  │      opacity ▬▬▬○    │  │ ▨ no valid measurement  │                 │     │   ·  ·╱╲· ·  │  │
│  │   ☐ Displacement     │  │ Ref. area: R1 · Desc 151│                 │     │ ·╱──╯   ╲·  ░│  │
│  │   ☑ Coherence mask   │  │ 2025-01-03 → 2025-06-14 │                 │     └──────────────┘  │
│  │   ☐ Uncertainty      │  └─────────────────────────┘                 │  ░ = gap  [Open ↗]    │
│  │ ▾ Sentinel-2 optical │                                              ├───────────────────────┤
│  │   ☐ True colour      │                                              │ ANOMALY SCREENING     │
│  │   ☐ NDWI water mask  │                                              │ 2 flags · statistical │
│  │ ▾ Vectors            │                                              │ 1 flag · Isol. Forest │
│  │   ☑ AOI boundaries   │  52.95720° N  62.12310° E   ├──┤ 500 m       │ score ≠ probability ⓘ │
│  │   ☑ Anomaly flags    │                     © basemap · Copernicus   │ [Review flags →]      │
│  │                      │                                              │ LIMITATIONS ▸         │
├──┴──────────────────────┴──────────────────────────────────────────────┴───────────────────────┤
│ TIMELINE  S1 │ ·  ·  ·  ·  · ·  ·  ·     ·  ·  ·  ·  · ·│  ← gap visible            [▴ expand]│
│           S2 │ ▪   ▪      ▪ ▪    ▪   ▪  ▪       ▪   ▪   │  ◀ ▶  [ 2025-06-14 ▾ ]  Compare ⇆   │
│              Jan      Feb      Mar      Apr      May      Jun                                  │
└────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Notes:
- Left panel tabs collapse into the rail on narrow desktops (< 1280 px): Objects / Layers become separate flyouts.
- Expanded timeline (240 px) shows the time-series chart for the current inspect point across the full width.
- Compare mode splits the map with a vertical swipe handle; each side has its own date chip and legend.

### Inspect popup (click on raster/point)

```text
┌ Pixel 52.9561 N, 62.1198 E ─────────────── ✕ ┐
│ LOS velocity     −12.4 ± 3.1 mm·yr⁻¹         │
│ Coherence        0.52 (valid ≥ 0.35)          │
│ Valid obs        19 / 23                      │
│ Period           2025-01-03 → 2025-06-14 UTC  │
│ Product          s1-desc-151 · run r-0042     │
│ [Time series]  [Copy coords]  [Provenance]    │
└───────────────────────────────────────────────┘
No-data pixel: "No valid measurement here (coherence below threshold in 17/23 dates)."
```

## 2. Monitoring overview — desktop

```text
┌ TopBar ─────────────────────────────────────────────────────────────────────────────────┐
├──┬──────────────────────────────────────────────────────────────────────────────────────┤
│▣ │ Monitoring overview                                         Data as of 2025-06-14 UTC│
│  │ ┌──────────┐┌──────────┐┌──────────┐┌──────────┐┌──────────┐┌──────────┐              │
│  │ │Objects 3 ││▲ Review 1││◌ Insuff. ││⏲ Outdated││⧗ Pending ││Last S1   │              │
│  │ │          ││          ││   1      ││   1      ││   0      ││2025-06-14│              │
│  │ └──────────┘└──────────┘└──────────┘└──────────┘└──────────┘└──────────┘              │
│  │ ┌ Sites ──────────────────────────────────────────────┐ ┌ Mini map ────────────────┐ │
│  │ │Status│Object        │Type│Last obs  │Age │Cover│Flags│ │   ▲      ○               │ │
│  │ │▲     │Varvara TSF-1 │TSF │2025-06-14│174d│38 % │ 2   │ │          ◌               │ │
│  │ │○     │Varvara TSF-2 │TSF │2025-06-14│174d│22 % │ 0   │ └──────────────────────────┘ │
│  │ │◌     │Altyntau      │TSF │—         │ —  │ —   │ —   │ ┌ Recent acquisitions ─────┐ │
│  │ └─────────────────────────────────────────────────────┘ │ S1 desc 151 06-14 ✓ proc. │ │
│  │ ┌ Coverage calendar (valid observations / month) ──────┐│ S2 L2A      06-12 ✓ 4 % cl│ │
│  │ │ TSF-1 ▮▮▮▯▮▮ … TSF-2 ▮▮▯▯▮▮ … Altyntau ░░░░░░        ││ S1 desc 151 06-02 ✗ fail  │ │
│  │ └──────────────────────────────────────────────────────┘└──────────────────────────┘ │
└──┴──────────────────────────────────────────────────────────────────────────────────────┘
```

## 3. Object detail — desktop

```text
┌ TopBar ───────────────────────────────────────────────────────────────────────────────┐
│ Sites / Varvara / Varvara TSF-1                                                       │
│ VARVARA TSF-1   ▲ Flagged for review   Last S1 2025-06-14 (174 d) ⏲   Geometry: point │
│ [Overview] Deformation  Optical  Quality  Anomalies  Provenance  Reports  [Open in map]│
├───────────────────────────────────────────┬───────────────────────────────────────────┤
│ ┌ Map (static view, 420 px) ────────────┐ │ SITE INFORMATION                          │
│ │                                        │ │ Operator   per 2024 disclosure  [src]    │
│ └────────────────────────────────────────┘ │ Region     Kostanay              [src]    │
│ ┌ LOS displacement, facility median ────┐  │ Status     not verified                  │
│ │ ±1σ band · gaps hatched · markers=acq │  │ Location   52.9572 N 62.1231 E  [src]     │
│ └───────────────────────────────────────┘  │ Boundary   not verified                  │
│ ┌ Velocity: window A vs B ──────────────┐  ├───────────────────────────────────────────┤
│ │ A 2025-01…03  B 2025-04…06  Δ −6.1    │  │ LIMITATIONS (always expanded)             │
│ └───────────────────────────────────────┘  │ • LOS only, single descending geometry    │
│                                            │ • Relative to reference area R1           │
│                                            │ • Not a safety assessment                 │
└────────────────────────────────────────────┴───────────────────────────────────────────┘
```

## 4. Anomaly review — desktop

```text
┌ Review queue (420 px) ──────────┬ Flag F-0012 · Varvara TSF-1 · statistical v0.1 ─────────┐
│ Filters: Site▾ Method▾ State▾   │ ┌ Map crop + flag polygon ┐ ┌ Evidence ───────────────┐ │
│ ▲ F-0012 TSF-1  stat.  open     │ │                         │ │ Feature: 90-day rate Δ  │ │
│ ▲ F-0013 TSF-1  IF     open     │ └─────────────────────────┘ │ Window A/B dates        │ │
│ ✓ F-0009 TSF-1  stat.  reviewed │ ┌ Time series vs history ─────────────────────────────┐│
│                                 │ │ current ─── ; prior years ┄┄ ; threshold ═══        ││
│                                 │ └─────────────────────────────────────────────────────┘│
│                                 │ Quality: coherence 0.44 · valid obs 19/23 · snow? flag  │
│                                 │ Score 0.91 (method-relative; calibration rate 5 %)      │
│                                 │ ┌ Notes & audit ──────────────────────────────────────┐ │
│                                 │ │ 2025-06-15 analyst A: …                            │ │
│                                 │ └─────────────────────────────────────────────────────┘ │
│                                 │ [Add note] [Mark reviewed ▾] [Request investigation]   │
└─────────────────────────────────┴─────────────────────────────────────────────────────────┘
```

## 5. Mobile (360–430 px)

Mobile is **read-only monitoring**: check status, open a site, look at the map and time series, read flags. Drawing, imports and review actions are desktop-only in MVP.

```text
┌──────────────────────────┐   ┌──────────────────────────┐   ┌──────────────────────────┐
│ ◇ GeoAI   [DEMO]   ☰     │   │ ← Varvara TSF-1      ⋯   │   │ ← Map                ⚙ │
│ Overview                  │   │ ▲ Flagged for review     │   │ ┌──────────────────────┐ │
│ ┌─────────┐┌─────────┐    │   │ Last S1 2025-06-14 ⏲174d │   │ │                      │ │
│ │Objects 3││▲Review 1│    │   │ Geometry: point only     │   │ │     MAP (full)       │ │
│ └─────────┘└─────────┘    │   │ ┌──────────────────────┐ │   │ │                      │ │
│ ┌─────────┐┌─────────┐    │   │ │ mini map             │ │   │ └──────────────────────┘ │
│ │◌Insuf. 1││⏲Outd. 1 │    │   │ └──────────────────────┘ │   │ Legend ▴ (collapsed)     │
│ └─────────┘└─────────┘    │   │ Quality ▮▮▮▮▯ 21/23 obs  │   │ ┌ bottom sheet ────────┐ │
│ Sites                     │   │ LOS displacement chart   │   │ │ ═══ drag             │ │
│ ▲ Varvara TSF-1   174 d  ›│   │ ─────────────────────    │   │ │ Layers · Date · Info │ │
│ ○ Varvara TSF-2   174 d  ›│   │ Flags (2)              › │   │ └──────────────────────┘ │
│ ◌ Altyntau          —    ›│   │ Limitations ▾            │   │                          │
├──────────────────────────┤   ├──────────────────────────┤   ├──────────────────────────┤
│ ▣ Overview ◎ Map ⚑ Flags ⚙│   │ ▣   ◎   ⚑   ⚙            │   │ ▣   ◎   ⚑   ⚙            │
└──────────────────────────┘   └──────────────────────────┘   └──────────────────────────┘
```

Tablet (768–1279 px): map full width; left and right panels become overlay drawers; timeline stays docked.

## 6. Public landing (desktop)

```text
┌ ◇ VAIS GeoAI        Methodology  Use cases  Research  Limitations   EN|RU  [Open platform] ┐
│                                                                                            │
│   Satellite monitoring for industrial sites         ┌ live demo map (static image) ──────┐ │
│   InSAR deformation, optical change and anomaly     │ synthetic site · labelled DEMO      │ │
│   screening for tailings facilities in Kazakhstan.  └─────────────────────────────────────┘ │
│   [Request a pilot]  [Explore the demo]                                                    │
│ ── What it does ── 4 columns: Observe · Measure · Screen · Review                          │
│ ── How it works ── Sentinel-1 → InSAR → time series → screening → specialist review       │
│ ── What it does not do ── (same visual weight as features)                                 │
│ ── Research basis ── methods, sites, references, "results: none published yet"            │
│ ── Pilot collaboration ── form                                                             │
│ Footer: VAIS Labs · vaislabs.com · data sources & licences · privacy                       │
└────────────────────────────────────────────────────────────────────────────────────────────┘
```

## 7. State catalogue (applies to every panel)

| State | Presentation |
| --- | --- |
| Loading | Skeleton matching final layout; map shows previous layer dimmed with spinner in layer item |
| Empty (no data exists) | Icon + reason + what would make data appear; never an empty chart axis |
| Insufficient data | Status badge + counts ("4 valid of 23 required") |
| Error (request failed) | Inline error with retry; keeps cached content with "showing data from …" |
| Offline/API down | Global banner; workspace read-only from cache |
| Outdated | Freshness label in amber-brown + clock icon; threshold per layer type (configurable) |
| Unauthorized | "You do not have access to this object" — no hint whether it exists |
