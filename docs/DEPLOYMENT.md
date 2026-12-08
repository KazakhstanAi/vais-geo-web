# Deployment

## 1. Options evaluated

| Option | Verdict | Reason |
| --- | --- | --- |
| Cloudflare Pages | Not chosen | The VAIS sites already run on **Workers with Static Assets** (`research-portfolio`, `vais-voice-web`); Cloudflare now steers new projects to Workers; we need Worker logic (`/api` proxy, tile cache, Access JWT) anyway |
| **Cloudflare Worker + Static Assets** | **Chosen for frontend** | Same pattern as existing sites; custom domain issues DNS + TLS automatically; edge cache for tiles; free/low cost |
| Next.js on Workers (OpenNext) | Not needed | No SSR requirement; extra adapter complexity |
| Backend on Workers/D1 | Not suitable | PostGIS, GDAL/rasterio (TiTiler) and Python scientific stack need a container/VM |
| **VPS + Docker Compose + Cloudflare Tunnel** | **Chosen for API/tiles** | Simple, cheap, no open inbound ports, matches existing tunnel practice |
| Managed PaaS (Fly.io, Render) / Kubernetes | Later, if scale needs it | Overkill for 2–5 sites and ≤ 50 users |

## 2. Topology

```text
                       ┌──────────────────────── Cloudflare (vaislabs.com zone) ────────────────────────┐
 Users ── HTTPS ──►    │ geo.vaislabs.com  → Worker "vais-geo-web"                                       │
                       │   static assets (prerendered public pages + SPA)                               │
                       │   /api/*      → Access JWT check → fetch(origin API)                           │
                       │   /tiles/*    → authz → Cache API → fetch(origin TiTiler)                      │
                       │   /pmtiles/*  → authz → R2 binding (range reads)                               │
                       │ Cloudflare Access app: /app/*, /api/* (except public paths)                    │
                       │ geo-api.vaislabs.com (proxied CNAME → Tunnel; reachable only via Access         │
                       │   service token from the Worker)                                               │
                       └─────────────────────────────────────┬──────────────────────────────────────────┘
                                                             │ Cloudflare Tunnel (outbound from VPS)
                     ┌───────────────────────────────────────▼────────────────────────────┐
                     │ VPS (Docker Compose)                                                │
                     │  cloudflared · api (FastAPI, uvicorn) · titiler · postgres+postgis │
                     │  caddy (internal routing) · backups (pgBackRest)                   │
                     └───────────────────────────────────────┬────────────────────────────┘
                                                             │ S3 API
                                              Object storage (R2 proposed): COG, PMTiles, reports, backups
                                                             ▲
                                     VAIS GeoAI Engine (separate compute, writes products + manifests)
```

## 3. Domains, DNS and TLS

| Name | Purpose | How created | TLS |
| --- | --- | --- | --- |
| `geo.vaislabs.com` | Frontend + same-origin API/tiles | Workers custom domain in `wrangler.jsonc` (current token can do this) | Automatic |
| `geo-api.vaislabs.com` | Origin for API + TiTiler (through Tunnel), not used by browsers | Tunnel public hostname (dashboard or token with DNS edit) | Universal SSL (`*.vaislabs.com`) |
| `geo-staging.vaislabs.com` | Staging frontend | Workers custom domain, protected by Access | Automatic |

**Why not `api.geo.vaislabs.com` / `tiles.geo.vaislabs.com`:** the zone is on the Free plan; Universal SSL covers only one subdomain level. Second-level names need Advanced Certificate Manager (~$10/month). Same-origin paths also remove CORS and keep auth cookies first-party. If separate public hostnames are later required (e.g. third-party API clients), use `geo-api.` / `geo-tiles.` or buy ACM.

**CORS:** none needed for the browser app. The API allows no cross-origin browser access by default; an allow-list is added only for future documented integrations.

## 4. Hosting choice for the backend

| Stage | Host | Notes |
| --- | --- | --- |
| Development | Local Docker Compose (API + PostGIS + TiTiler + MinIO) | Mirrors production |
| Staging / research demo | **Existing Contabo VPS ("JHub")**: 6 vCPU, 11 GiB RAM, 193 GB free disk, France | Install Docker; separate Compose project and Unix user; runs alongside an unrelated app — acceptable for public research data only |
| Pilot production | **Dedicated VPS** (≥ 4 vCPU / 16 GB / 200 GB NVMe). Data-residency decision decides the provider: EU (Hetzner/Contabo, ~€15–30/mo) for research-only; **Kazakhstan** provider (e.g. QazCloud, PS Cloud Services, Hoster.kz — pricing to be quoted) if pilot customers' personal or site data must stay in-country | Backups to a second provider |

The `vpn` host has a changed SSH host key and `arcane` is unreachable; neither is proposed until the owner verifies them.

## 5. Object storage

Cloudflare R2 is proposed (S3-compatible, no egress fees, Worker binding for PMTiles). **R2 is not yet enabled on the account** — enabling requires a payment method in the dashboard; the free tier covers 10 GB storage. If in-country storage is required, use S3-compatible storage at the Kazakhstan provider or MinIO on the VPS, and keep R2 for public research products only.

## 6. Environment variables

| Variable | Where | Example | Secret |
| --- | --- | --- | --- |
| `VITE_DATA_MODE` | build | `demo` / `live` | no |
| `VITE_PUBLIC_BASEMAP_STYLE` | build | `/basemap/style.json` | no |
| `VITE_SENTRY_DSN` (optional) | build | — | no (public by design) |
| `APP_ENV` | Worker var | `production` | no |
| `API_ORIGIN` | Worker var | `https://geo-api.vaislabs.com` | no |
| `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` | Worker var | — | no |
| `ORIGIN_CLIENT_ID`, `ORIGIN_CLIENT_SECRET` | Worker secret | Access service token for origin | **yes** |
| `DATABASE_URL` | API | — | **yes** |
| `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET_*` | API, TiTiler | — | **yes** |
| `ACCESS_JWKS_URL`, `ACCESS_AUD` | API | — | no |
| `TUNNEL_TOKEN` | cloudflared | — | **yes** |

Satellite provider credentials (Copernicus Data Space etc.) belong only to the Engine.

## 7. CI/CD (GitHub Actions)

```text
PR:      install → typecheck → lint → unit/contract → build → Playwright (MSW) + axe + visual → preview deploy
         (wrangler versions upload → preview URL commented on PR, protected by Access)
main:    same checks → deploy to staging (geo-staging) → smoke tests
tag v*:  manual approval (GitHub Environment "production") → wrangler deploy → smoke tests → release notes
backend: separate repo/pipeline → build images → push GHCR → staging pulls via `docker compose pull && up -d`
         → migration job (Alembic) → health check; production by tag with approval
```

Deploy credentials: a scoped Cloudflare API token (Workers Scripts edit + Workers Routes edit for the zone) in GitHub Environment secrets — not the personal OAuth session.

## 8. Environments

| Env | Frontend | Data mode | Backend | Access |
| --- | --- | --- | --- | --- |
| dev | `localhost` (Vite + Wrangler) | demo or local live | local Compose | none |
| preview | per-PR Worker version URL | demo | — | Access (team) |
| staging | `geo-staging.vaislabs.com` | live (staging API) + demo | VPS staging | Access (team) |
| production | `geo.vaislabs.com` | public: demo + public research; app: live | pilot VPS | Access (pilot users) |

## 9. Monitoring and logging

- Worker: Workers Logs/observability (enabled like existing Workers), Workers Analytics; alert on 5xx rate.
- Frontend errors: Sentry (EU region, PII scrubbing) or self-hosted GlitchTip on the VPS.
- API: structured JSON logs (request id, org, latency), `/healthz` and `/readyz`; uptime checks (e.g. Better Stack / UptimeRobot free) on `geo.vaislabs.com/api/v1/healthz`.
- Host: node exporter + small Grafana/Prometheus *only if needed*; start with Netdata or provider monitoring.
- Data freshness alert: daily job warns when any site exceeds `outdated_after_days` (this is product monitoring, not infrastructure).

## 10. Cost estimate (monthly, pilot scale, USD, proposal)

| Item | Low | Expected | Notes |
| --- | --- | --- | --- |
| Workers | 0 | 5 | Free tier likely sufficient; Paid plan $5 for higher limits/CPU |
| Cloudflare Access | 0 | 0 | Free ≤ 50 users |
| R2 | 0 | 2–5 | 10 GB free; COG stacks for 2–5 sites ≈ 20–100 GB |
| Staging VPS (existing) | 0 | 0 | Already rented |
| Pilot VPS | 15 | 30–60 | EU vs Kazakhstan provider |
| Backups storage | 1 | 3 | |
| Error tracking / uptime | 0 | 0–26 | Free tiers usually enough |
| Licensed satellite basemap | 0 | 0–100 | Only if high-res commercial imagery is required |
| **Total** | **~$16** | **~$40–200** | Excludes Engine compute (GPU/InSAR) |

## 11. Rollback

- Frontend: every deploy is a Worker version; `wrangler rollback <version-id>` (or gradual deployments 10 % → 100 % for risky releases). Static assets are versioned with the Worker.
- API: images tagged by git SHA; `docker compose` pinned tags; rollback = previous tag + down-migration only if the migration was declared reversible (migrations are expand/contract to avoid down-migrations).
- Data: products are immutable and versioned; "rollback" of a bad processing run = mark run `withdrawn` → API stops serving it; tiles URLs change so caches do not serve it.
- Documented in `docs/runbooks/rollback.md` at implementation (follow the `vais-voice-web` rollback doc pattern).

## 12. Required account actions (owner)

1. Enable R2 (or decide on alternative storage).
2. Create a Cloudflare Zero Trust team (free) and allow Access configuration, or issue an API token with Access + DNS edit scopes.
3. Create a scoped deploy token for CI.
4. Decide pilot hosting region (EU vs Kazakhstan) after legal input.
5. Verify the `vpn` host key change.
