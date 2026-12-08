import { describe, expect, it } from "vitest";
import worker, { type Env } from "../worker/index";

const env = (over: Partial<Env> = {}): Env => ({
  ASSETS: { fetch: async () => new Response("asset") } as unknown as Fetcher,
  APP_ENV: "test",
  API_ORIGIN: "",
  TILES_ORIGIN: "",
  ACCESS_TEAM_DOMAIN: "",
  ACCESS_AUD: "",
  ...over,
});
const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
const call = (path: string, e: Env, init?: RequestInit) =>
  worker.fetch(new Request(`https://geo.example${path}`, init), e, ctx);

describe("edge worker", () => {
  it("serves static assets for non-API paths", async () => {
    expect(await (await call("/app/overview", env())).text()).toBe("asset");
  });
  it("answers 503 problem+json while the Engine API is not connected", async () => {
    const res = await call("/api/v1/sites", env());
    expect(res.status).toBe(503);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(((await res.json()) as { code: string }).code).toBe("api_not_configured");
  });
  it("requires a Cloudflare Access JWT when Access is configured", async () => {
    const e = env({
      ACCESS_TEAM_DOMAIN: "team.cloudflareaccess.com",
      ACCESS_AUD: "aud",
      API_ORIGIN: "https://origin.example",
    });
    expect((await call("/api/v1/sites", e)).status).toBe(401);
    expect((await call("/api/v1/sites", e, { headers: { "cf-access-jwt-assertion": "not-a-jwt" } })).status).toBe(401);
  });
  it("keeps the public edge status endpoint open", async () => {
    const res = await call("/api/_edge/status", env({ ACCESS_TEAM_DOMAIN: "t", ACCESS_AUD: "a" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ api_configured: false, access_enforced: true });
  });
  it("rejects writes to tiles", async () => {
    expect((await call("/tiles/x", env({ TILES_ORIGIN: "https://t.example" }), { method: "POST" })).status).toBe(405);
  });
});
