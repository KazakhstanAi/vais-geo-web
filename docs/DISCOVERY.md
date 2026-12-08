# Discovery report

Inspection date: 2026-12-07. Method: read-only inspection of GitHub repositories, the Cloudflare account (via an existing Wrangler OAuth session) and SSH-reachable servers. Nothing was deployed, created, modified or deleted.

## 1. Repositories inspected (GitHub organisation `KazakhstanAi`)

| Repository | Relevance | Findings |
| --- | --- | --- |
| `central-asia-geoai` (private) | The VAIS GeoAI Engine | Research-design stage. Python package is a version-only scaffold (0.1.0). No processing code, no datasets, no results, no model weights, no API. Docs define platform entities (`Object`, `Acquisition`, `ProcessingRun`, `Observation`, `TimeSeries`, `ModelVersion`, `Assessment`, `Layer`) and API invariants (UTC, explicit units, versions on every response, missing stays missing, `anomaly_score` never named `failure_probability`). |
| `research-portfolio` (public) | `vaislabs.com` | Astro 7 static site, EN/RU, deployed as the Cloudflare Worker `research-portfolio` with a custom domain. Source of brand tokens, fonts and the VAIS mark. Has a GeoAI research page and annotated references. |
| `vais-voice-web` (private) | `voice.vaislabs.com` | Vite 8 + React 19 + TypeScript + Hono Worker + D1, Cloudflare Vite plugin, Vitest, Playwright visual snapshots, axe-core. **Best template** for the GeoAI web app: same team conventions, CI and deployment pattern. |

Additional untracked planning documents appeared in the local `central-asia-geoai/docs` clone during this session (`SITE_SELECTION.md`, `RESEARCH_FOUNDATION.md`, `REPOSITORY_ASSESSMENT.md`, `BIBLIOGRAPHY.md`), apparently written by a parallel planning session for the Engine. They were read but not modified. Relevant content:

- Priority: **Altyntau first, Varvara second**; audit window 2024–2026.
- First experiment: **statistical threshold vs Isolation Forest** on the same consecutive-90-day LOS rate-change feature, compared at equivalent calibration flagging rates.
- Varvara TSF-1 and TSF-2 points come from an operator disclosure (Solidcore 2024 integrated report); no reviewed polygons exist. Altyntau has no verified location point or polygon.
- Null geometry is valid registry data and must never be replaced by invented polygons.
- Preliminary, user-supplied: ~23 Altyntau and ~22 Varvara 2025 descending Sentinel-1 acquisitions (not independently verified).

## 2. Brand

| Item | Value | Source |
| --- | --- | --- |
| Mark | Geometric "V" with orbit arc and dot (inline SVG) | `research-portfolio/src/components/VaisMark.astro` |
| Display font | Unbounded Variable (Latin + Cyrillic, self-hosted) | `docs/visual-identity.md` |
| Body font | Golos Text Variable (self-hosted) | same |
| Dark palette | `#100b1d` bg, `#191225` surface, `#f2edf9` text, `#b0a7c0` muted, `#3b2e4c` rules, `#c3a8ff` amethyst accent | `src/styles/cosmos.css` |
| Light palette (legacy editorial) | `#f5f3ec` bg, `#24241f` text, `#65645d` muted, `#d4d1c7` rules | `src/styles/global.css` |
| GeoAI project accent | `#a34630` (terracotta), soft `#f3e2d7` | `src/styles/projects.css` |
| Languages | English (`/`) and Russian (`/ru`); no Kazakh yet | `BaseLayout.astro` |

No official brand book was found. The values above are the implemented identity and are treated as verified for consistency; anything new (e.g. a dark-theme variant of the GeoAI accent) is marked as a proposal in the design system.

## 3. Cloudflare account

| Item | Finding |
| --- | --- |
| Access | Wrangler OAuth session is valid (refreshed automatically) |
| Token scopes | Workers scripts/routes/KV write, D1 write, Pages write, Queues write, SSL certs write, **Zone read only**, no DNS write, no Access/Zero Trust scope |
| Zones | `vaislabs.com` (Free plan, active), one unrelated zone |
| Workers | `research-portfolio` (vaislabs.com), `vais-voice-web` (voice.vaislabs.com), one unrelated |
| Pages projects | None. **The brief says "Cloudflare Pages"; the site actually runs on Workers with Static Assets.** |
| D1 | `vais-voice-demo`, one unrelated |
| R2 | **Not enabled** on the account (API error 10042) |
| Tunnel | A named tunnel on the local workstation publishes `enterprise.`, `inference.voice.` and `chat.vaislabs.com` to local ports |
| `geo.vaislabs.com` | Does not resolve. Free to use. |

Consequences:

1. A Workers custom domain (`geo.vaislabs.com`) can be attached with the current token; Cloudflare creates the DNS record and certificate.
2. Creating tunnel DNS records, R2 buckets and Access applications requires the dashboard or a token with additional scopes.
3. **Universal SSL on the Free plan covers `vaislabs.com` and `*.vaislabs.com` only.** Proxied names such as `api.geo.vaislabs.com` or `tiles.geo.vaislabs.com` are *not* covered and would need Advanced Certificate Manager (paid). The plan therefore uses same-origin paths (`geo.vaislabs.com/api`, `/tiles`) and single-level origin names (`geo-api.vaislabs.com`).

## 4. Rented servers

| Alias | Finding | Suitability |
| --- | --- | --- |
| `JHub` | Contabo VPS, Ubuntu 24.04, 6 vCPU AMD EPYC, 11 GiB RAM, 193 GB disk (4% used), located in France. Runs another project (`oryn`, its tunnel), a bot and Caddy. Docker not installed. SSH open. | Adequate for a **staging** API + PostGIS + TiTiler stack via Docker Compose behind a Cloudflare Tunnel. Shared with unrelated workloads, so not recommended for production pilot data. |
| `arcane` | AWS host, SSH connection timed out | Not usable / unknown |
| `vpn` | AWS host, **SSH host key has changed** (strict checking refused the connection) | Must be verified by the owner before any use. Not bypassed. |

No GPU host was reachable. InSAR processing (Engine) is out of scope for the web servers.

## 5. Confirmed requirements, assumptions, blockers

### Confirmed

- Target domain is unused and can be attached to a Worker.
- Existing team stack: Vite/React/TS on Workers, Astro static site, FastAPI services, Cloudflare Tunnel for origin exposure.
- Engine has no API, data or results yet → frontend must be built against mocks.

### Assumptions (need confirmation)

- A1. The web app lives in a **new repository** `KazakhstanAi/vais-geo-web`, not inside the Engine or portfolio repo.
- A2. The public landing for GeoAI lives on `geo.vaislabs.com`; `vaislabs.com/projects/geoai` remains the research article and links to it.
- A3. The FastAPI backend that serves the web app is owned by the Engine project; this plan only proposes the contract.
- A4. Pilot users ≤ 50 during the MVP (fits Cloudflare Access free tier).

### Blockers

| # | Blocker | Owner | Impact |
| --- | --- | --- | --- |
| B1 | No verified geometry for Altyntau; no reviewed polygons for Varvara | Research | Real site pages show "geometry not verified"; no area statistics |
| B2 | No processed datasets or API | Engine | MVP runs in demo mode |
| B3 | R2 not enabled; token lacks DNS/Access scopes | Account owner | Needed for tiles storage, tunnel DNS, Access policies |
| B4 | Production hosting and data residency decision (EU VPS vs Kazakhstan hosting) | Business/legal | Required before storing industrial customer data or user personal data |
| B5 | `vpn` host key change unexplained | Account owner | Security check before use |
| B6 | Redistribution rights for basemap tiles and facility documents | Research/legal | Choice of basemap; publication of geometry |
