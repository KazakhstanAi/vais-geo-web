import type { z } from "zod";
import { ApiError, type ApiAdapter } from "./adapter";
import {
  anomalyFlagSchema,
  collectionSchema,
  observationSchema,
  seriesSchema,
  siteDetailSchema,
  siteSummarySchema,
} from "./schemas";

const BASE = "/api/v1";

async function request<T>(path: string, signal?: AbortSignal, schema?: z.ZodTypeAny): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    signal,
    credentials: "same-origin",
    headers: { accept: "application/json" },
  });
  if (!res.ok) {
    let code = "http_error";
    let detail = res.statusText;
    try {
      const p = (await res.json()) as { code?: string; detail?: string; title?: string };
      code = p.code ?? code;
      detail = p.detail ?? p.title ?? detail;
    } catch {
      /* non-JSON error body */
    }
    // 403 and 404 are presented identically so the UI does not reveal object existence.
    throw new ApiError(res.status === 403 ? 404 : res.status, code, detail);
  }
  const json: unknown = await res.json();
  if (schema) {
    const parsed = schema.safeParse(json);
    if (!parsed.success)
      throw new ApiError(502, "contract_violation", `Response for ${path} violates the API contract`, false);
  }
  return json as T;
}

const q = (params: Record<string, string | null | undefined>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) s.set(k, v);
  const str = s.toString();
  return str ? `?${str}` : "";
};

export function createHttpAdapter(): ApiAdapter {
  return {
    mode: "live",
    getSession: (signal) => request("/me", signal),
    listSites: (signal) => request("/sites", signal, collectionSchema(siteSummarySchema)),
    getSite: (id, signal) => request(`/sites/${encodeURIComponent(id)}`, signal, siteDetailSchema),
    listObservations: (o, signal) =>
      o.siteId
        ? request(
            `/sites/${encodeURIComponent(o.siteId)}/observations${q({ sensor: o.sensor })}`,
            signal,
            collectionSchema(observationSchema),
          )
        : request(`/observations${q({ sensor: o.sensor })}`, signal, collectionSchema(observationSchema)),
    getLayers: (siteId, date, signal) =>
      request(`/sites/${encodeURIComponent(siteId)}/layers${q({ time: date })}`, signal),
    getTimeSeries: (siteId, kind, point, signal) =>
      request(
        `/sites/${encodeURIComponent(siteId)}/timeseries${q({ kind, point: point ? `${point[0]},${point[1]}` : null })}`,
        signal,
        seriesSchema,
      ),
    listAnomalies: (siteId, signal) =>
      request(
        siteId ? `/sites/${encodeURIComponent(siteId)}/anomalies` : "/anomalies",
        signal,
        collectionSchema(anomalyFlagSchema),
      ),
    getQuality: (siteId, signal) => request(`/sites/${encodeURIComponent(siteId)}/quality`, signal),
    listJobs: (siteId, signal) => request(`/jobs${q({ site: siteId })}`, signal),
    listReports: (siteId, signal) =>
      request(siteId ? `/sites/${encodeURIComponent(siteId)}/reports` : "/reports", signal),
    inspect: (siteId, lngLat, signal) =>
      request(`/sites/${encodeURIComponent(siteId)}/inspect${q({ point: `${lngLat[0]},${lngLat[1]}` })}`, signal),
  };
}
