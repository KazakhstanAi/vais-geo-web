/**
 * VAIS GeoAI edge worker (Cloudflare Workers + Static Assets).
 *
 * - Static assets (SPA) are served by the platform; this code runs only for /api/* and /tiles/*.
 * - /api/*   → same-origin proxy to API_ORIGIN (FastAPI behind Cloudflare Tunnel).
 * - /tiles/* → same-origin proxy to TILES_ORIGIN (TiTiler) with edge caching for immutable product URLs.
 * - When ACCESS_TEAM_DOMAIN and ACCESS_AUD are set, requests to non-public paths must carry a valid
 *   Cloudflare Access JWT; the origin re-verifies it (defence in depth, docs/SECURITY.md).
 * - Until the Engine API exists the origins are empty and these routes answer 503 problem+json;
 *   the frontend then runs on its built-in demonstration adapter.
 */
import { createRemoteJWKSet, jwtVerify } from "jose";

export interface Env {
  ASSETS: Fetcher;
  APP_ENV: string;
  API_ORIGIN: string;
  TILES_ORIGIN: string;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
  ORIGIN_CLIENT_ID?: string;
  ORIGIN_CLIENT_SECRET?: string;
}

const PUBLIC_API = [/^\/api\/v1\/healthz$/, /^\/api\/v1\/public\//, /^\/api\/_edge\/status$/];

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
};

function problem(status: number, code: string, detail: string): Response {
  return new Response(JSON.stringify({ type: "about:blank", title: code, status, code, detail }), {
    status,
    headers: { "content-type": "application/problem+json", "cache-control": "no-store", ...SECURITY_HEADERS },
  });
}

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
let jwksDomain = "";

export async function verifyAccess(request: Request, env: Env): Promise<{ ok: true; sub: string } | { ok: false }> {
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) return { ok: false };
  try {
    if (!jwks || jwksDomain !== env.ACCESS_TEAM_DOMAIN) {
      jwks = createRemoteJWKSet(new URL(`https://${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`));
      jwksDomain = env.ACCESS_TEAM_DOMAIN;
    }
    const { payload } = await jwtVerify(token, jwks, {
      issuer: `https://${env.ACCESS_TEAM_DOMAIN}`,
      audience: env.ACCESS_AUD,
    });
    return { ok: true, sub: String(payload.sub ?? "") };
  } catch {
    return { ok: false };
  }
}

function accessEnabled(env: Env): boolean {
  return Boolean(env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD);
}

async function proxy(request: Request, env: Env, origin: string, path: string): Promise<Response> {
  const url = new URL(request.url);
  const target = new URL(path + url.search, origin);
  const headers = new Headers(request.headers);
  headers.delete("cookie"); // origin authenticates via Access JWT, not browser cookies
  headers.set("x-forwarded-host", url.host);
  if (env.ORIGIN_CLIENT_ID && env.ORIGIN_CLIENT_SECRET) {
    headers.set("cf-access-client-id", env.ORIGIN_CLIENT_ID);
    headers.set("cf-access-client-secret", env.ORIGIN_CLIENT_SECRET);
  }
  const res = await fetch(target, {
    method: request.method,
    headers,
    body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
    redirect: "manual",
  });
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
  return out;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const isApi = url.pathname.startsWith("/api/");
    const isTiles = url.pathname.startsWith("/tiles/");
    if (!isApi && !isTiles) return env.ASSETS.fetch(request);

    if (url.pathname === "/api/_edge/status")
      return Response.json(
        {
          env: env.APP_ENV,
          api_configured: Boolean(env.API_ORIGIN),
          tiles_configured: Boolean(env.TILES_ORIGIN),
          access_enforced: accessEnabled(env),
        },
        { headers: { "cache-control": "no-store", ...SECURITY_HEADERS } },
      );

    const isPublic = PUBLIC_API.some((r) => r.test(url.pathname));
    if (accessEnabled(env) && !isPublic) {
      const v = await verifyAccess(request, env);
      if (!v.ok) return problem(401, "unauthenticated", "A valid Cloudflare Access session is required.");
    }

    if (isApi) {
      if (!["GET", "HEAD", "POST", "PATCH", "DELETE"].includes(request.method))
        return problem(405, "method_not_allowed", "Method not allowed.");
      if (!env.API_ORIGIN)
        return problem(
          503,
          "api_not_configured",
          "The VAIS GeoAI Engine API is not connected. The web app runs in demonstration mode.",
        );
      return proxy(request, env, env.API_ORIGIN, url.pathname);
    }

    // tiles: GET only, immutable product URLs are cached at the edge
    if (request.method !== "GET") return problem(405, "method_not_allowed", "Tiles are read-only.");
    if (!env.TILES_ORIGIN) return problem(503, "tiles_not_configured", "No tile service is connected.");
    // Private products must not be shared across organisations through the cache: org-scoped
    // tile URLs carry the organisation in the path (/tiles/org/{org}/...), which is part of the key.
    const cache = caches.default;
    const key = new Request(url.toString(), { method: "GET" });
    const hit = await cache.match(key);
    if (hit) return hit;
    const res = await proxy(request, env, env.TILES_ORIGIN, url.pathname.replace(/^\/tiles/, ""));
    if (res.ok && url.pathname.startsWith("/tiles/public/")) {
      const cached = new Response(res.body, res);
      cached.headers.set("cache-control", "public, max-age=31536000, immutable");
      ctx.waitUntil(cache.put(key, cached.clone()));
      return cached;
    }
    return res;
  },
} satisfies ExportedHandler<Env>;
