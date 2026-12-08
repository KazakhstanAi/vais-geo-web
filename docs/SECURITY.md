# Security

## 1. Threat model (summary)

| Asset | Threat | Primary control |
| --- | --- | --- |
| Private industrial site data (geometry, deformation, flags, reviews) | Cross-tenant access, IDOR, scraping | Org-scoped authorisation on every query; opaque IDs; uniform 404 for no-access |
| Sensitive infrastructure locations | Misuse of fine-grained geometry | Publication review before `public_research` visibility (Engine data-governance rule) |
| Satellite provider credentials (Copernicus, etc.) | Leakage to browser | Credentials exist only in Engine secrets; web tier never holds them |
| User accounts | Credential stuffing, session theft | IdP-managed auth (Access/OIDC), MFA for admins, HttpOnly cookies |
| Uploaded GeoJSON | Malicious/oversized payloads | Size limits, schema/topology validation, no server-side eval, stored as data only |
| Tile/API endpoints | Abuse, cost amplification | Rate limiting, allow-listed render params, edge caching |

## 2. Authentication

**MVP (pilot ≤ 50 users):** Cloudflare Access (Zero Trust, free tier) protects `geo.vaislabs.com/app/*` and `/api/*` (except public research and demo endpoints). Identity: email one-time PIN or Google/Microsoft IdP. The Worker verifies the `Cf-Access-Jwt-Assertion` JWT (issuer, audience, signature via team JWKS) and forwards a signed internal identity header to the API over the tunnel. The API **re-verifies** the Access JWT; it never trusts a plain header.

**Pilot/SaaS:** migrate to an OIDC provider supporting organisations (self-hosted Keycloak/Zitadel, or a managed provider with acceptable data residency). Sessions: HttpOnly, Secure, SameSite=Lax cookies on `geo.vaislabs.com`; no tokens in `localStorage`. MFA required for org and platform admins.

## 3. Authorisation

Roles: `public`, `researcher`, `analyst`, `org_admin`, `platform_admin`. Permissions (excerpt):

| Permission | public | researcher | analyst | org_admin | platform_admin |
| --- | --- | --- | --- | --- | --- |
| View public research sites & demo | ✔ | ✔ | ✔ | ✔ | ✔ |
| View org sites/layers | | own org | own org | own org | all (audited) |
| Export data | | ✔ | ✔ | ✔ | ✔ |
| Review flags (notes, decisions) | | ✔ (research org) | ✔ | ✔ | |
| Manage AOIs, notifications | | | | ✔ | ✔ |
| Manage members | | | | ✔ | ✔ |
| Tenants, quotas, audit viewer | | | | | ✔ |

- Enforcement in the API (FastAPI dependency + PostgreSQL **row-level security** keyed on `org_id` as defence in depth). The frontend only hides UI.
- Tile and PMTiles requests for `organization` products are authorised in the Worker before cache lookup; cache keys include org.
- Public research data and private customer data live in separate schemas and storage prefixes (`public/`, `org/{org_id}/`), with separate bucket credentials for TiTiler readers where feasible.

## 4. Input and upload handling

- All request bodies validated by Pydantic models; query params allow-listed.
- GeoJSON import: ≤ 5 MB, ≤ 10 000 vertices, Polygon/MultiPolygon only, valid topology, WGS84 bounds check, area limit per plan; parsed in a Web Worker client-side and re-validated server-side; stored in PostGIS, never written to disk as files.
- Report downloads via short-lived signed URLs (≤ 10 min).
- Contact form: Turnstile, length limits, stored with minimal PII.

## 5. Platform security headers (Worker)

`Content-Security-Policy` (self + tile/basemap origins; `worker-src blob:` for MapLibre), `Strict-Transport-Security` (preload after stabilisation), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (no camera/mic/geolocation unless used), `frame-ancestors 'none'`.

## 6. Rate limiting and abuse

- Cloudflare WAF managed rules (free) + rate-limiting rule on `/api/*` (per IP), Worker-side per-user limits for exports and tile misses.
- TiTiler accepts only signed/allow-listed product URLs; arbitrary `url=` parameters are disabled.

## 7. Audit logging

Append-only `audit_log` table: actor, org, action, object, before/after hash, IP (truncated), user agent, timestamp. Logged: sign-in, exports, review decisions, AOI changes, membership/role changes, admin cross-tenant reads. Retention 1 year (proposal).

## 8. Secrets

- Worker secrets via `wrangler secret`; API secrets via environment files outside Git on the host or Docker secrets; CI secrets in GitHub Environments with required reviewers for production.
- Tunnel credentials stored only on the host; rotated on staff changes.
- No secret in `VITE_*` variables (they are public by design).
- Gitleaks in CI; `.env*` ignored.

## 9. Backup and recovery

- PostgreSQL: nightly `pg_dump` + WAL archiving (pgBackRest) to object storage in a different provider/region; retention 30 days; quarterly restore drill.
- Object storage: versioning on processed-products bucket; Engine manifests make products reproducible.
- RPO 24 h / RTO 8 h for the pilot (proposal).

## 10. Supply chain

Dependabot/Renovate, `npm audit` and `pip-audit` in CI, lockfiles committed, pinned GitHub Actions by SHA, container images scanned (Trivy), minimal base images.

## 11. Data residency and compliance (requires legal confirmation)

- Kazakhstan's Law "On Personal Data and Their Protection" requires personal data of Kazakhstan residents in electronic databases to be stored on servers located in Kazakhstan. User accounts of Kazakhstan pilot customers are personal data. **Options:** (a) host the user/review database in a Kazakhstan data centre; (b) keep only pseudonymous IDs outside Kazakhstan with identity held by a Kazakhstan-hosted IdP; (c) obtain legal opinion that the pilot setup is compliant.
- Industrial customers may contractually require in-country hosting of their site data and restrict foreign cloud processing. Cloudflare edge caching of private tiles must be reviewed against such contracts (can be disabled per org).
- Public research data (Copernicus-derived, publication-reviewed) can be hosted in the EU.
