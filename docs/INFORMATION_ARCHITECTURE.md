# Information architecture

## 1. Route map

Locale prefix: English is unprefixed (matching `vaislabs.com`), Russian `/ru`, Kazakh reserved `/kk`. The workspace keeps the locale in the URL too, so shared links open in the sender's language unless the user's preference overrides.

```text
PUBLIC (prerendered, no auth)
/                         Landing
/methodology              How it works: Sentinel-1 InSAR, Sentinel-2 optical, ML screening
/use-cases                Tailings, mines, reservoirs, infrastructure (future types labelled "planned")
/research                 Research hub (public subset)
/research/methodology     Questions, hypotheses, evaluation protocol
/research/sites           Study-site selection criteria and verification status
/research/references      Literature
/research/results         Published results or "none yet"
/limitations              Scientific limitations and intended use
/pilot                    Contact / pilot collaboration
/legal/*                  Terms, privacy, data sources & licences
/sign-in                  → Cloudflare Access (MVP) / IdP (later)

WORKSPACE (auth; demo mode may expose a public read-only demo org)
/app                              → redirect to /app/overview
/app/overview                     Monitoring overview
/app/explorer                     Geo Explorer  ?site=&layers=&t=&cmp=&v=
/app/sites                        Site list
/app/sites/:siteId                Object detail → /overview
/app/sites/:siteId/deformation
/app/sites/:siteId/optical
/app/sites/:siteId/quality
/app/sites/:siteId/anomalies
/app/sites/:siteId/provenance
/app/sites/:siteId/reports
/app/analytics                    Analytics hub
/app/analytics/deformation        LOS / velocity / velocity change
/app/analytics/timeseries         Multi-point inspection
/app/analytics/anomalies          Spatial distribution, method comparison
/app/analytics/surface            Water & vegetation
/app/analytics/coverage           Observation coverage
/app/review                       Anomaly review queue
/app/review/:flagId               Flag detail
/app/research                     Internal research: datasets, model cards, experiments
/app/settings/profile
/app/settings/preferences
/app/settings/aois
/app/settings/notifications
/app/settings/organization        (org admin)
/app/settings/members             (org admin)
/app/settings/processing          Processing history
/app/settings/api                 (later)
/app/admin/*                      Platform admin (later)
```

## 2. Navigation model

- **Top bar:** product mark · global site search (⌘K) · DEMO badge · locale · theme · user menu.
- **Nav rail (left, icons + labels on hover):** Overview, Explorer, Sites, Analytics, Review (badge = open flags), Research, Settings.
- **Context:** the selected site persists across Explorer, Analytics and Object detail (URL param + store), so switching views keeps focus.
- **Deep links:** every map state, chart selection and flag has a stable URL.

## 3. Object model as seen by users

```text
Organisation
 └─ Site group (e.g. "Varvara")
     └─ Monitored object (e.g. "Varvara TSF-1", type = tailings_storage_facility)
         ├─ Geometry versions (point / polygon, verification state)
         ├─ AOIs (analysis AOI, processing buffer, reference area)
         ├─ Acquisitions (S1, S2)
         ├─ Products / layers (per date or pair)
         ├─ Time series (aggregate, points)
         ├─ Assessments (method, version, status, score)
         └─ Flags → Reviews (notes, outcome, audit)
```

## 4. User journeys

### J1 · Public visitor → pilot request
Landing → reads capabilities → Methodology → Limitations → opens public demo (Explorer, demo org, synthetic site) → Pilot form → confirmation with response expectation.

### J2 · Analyst morning check
Overview → sees "2 objects require review", "1 object data outdated (31 days)" → clicks flagged object → Object detail / Anomalies → opens flag → Review detail: compares velocity windows, checks coherence and coverage → adds note, marks "needs field check", assigns engineer → exports PDF summary.

### J3 · Researcher compares methods
Analytics / Anomalies → selects site + date window → toggles method (statistical vs Isolation Forest) → map shows both flag sets with agreement styling → histogram of scores at equal calibration flag rate → opens provenance for model versions → exports CSV.

### J4 · Explorer investigation
Explorer → selects site → enables InSAR velocity + coherence mask → timeline: selects 2025-06 → clicks pixel → inspect popup shows value ± uncertainty, coherence, valid-observation count → "Open time series" → bottom panel chart → compare swipe with Sentinel-2 true colour on nearest cloud-free date.

### J5 · Org admin onboarding a new AOI
Settings / AOIs → draws or imports GeoJSON → validation (geometry, size, self-intersection) → submits as "requested AOI" → status "processing pending" until Engine accepts → appears in Overview with pending state.

### J6 · Insufficient data path
Analyst opens Altyntau → header: "Geometry not verified · Insufficient data" → Deformation tab shows empty state explaining why (no verified AOI, N acquisitions, coverage below threshold) and what is needed; no chart with zeros.

## 5. Content ownership

| Content | Source of truth |
| --- | --- |
| Sites, geometry, verification state | Engine site registry (API) |
| Measurements, layers, assessments | Engine API |
| Reviews, notes, org settings | Web platform DB (FastAPI service, same PostGIS cluster, separate schema) |
| Methodology, limitations, references | Repo markdown (MDX), reviewed by research lead |
| UI strings | `src/i18n/{en,ru,kk}/*.json` |
