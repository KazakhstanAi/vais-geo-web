import { ApiError, type ApiAdapter } from "../adapter";
import type { Collection, Session } from "../contracts";
import {
  buildDataset,
  displacementSeries,
  inspectAt,
  layersFor,
  opticalSeries,
  qualityFor,
  type DemoDataset,
} from "./generate";

function delay<T>(value: () => T, ms: number, signal?: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Aborted", "AbortError"));
    const timer = setTimeout(() => {
      try {
        resolve(value());
      } catch (e) {
        reject(e);
      }
    }, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
}

export const DEMO_SESSION: Session = {
  mode: "demo",
  user: null,
  role: "public",
  org: { id: "demo", name: "Public demonstration" },
  permissions: ["sites.read_public", "data.export"],
};

export function createMockAdapter(
  opts: { now?: Date; latencyMs?: number } = {},
): ApiAdapter & { dataset: DemoDataset } {
  const ds = buildDataset(opts.now ?? new Date());
  const ms = opts.latencyMs ?? 120;
  const asOf = () => ds.now.toISOString();
  const coll = <T>(items: T[]): Collection<T> => ({ items, next_cursor: null, data_as_of: asOf(), mode: "demo" });
  const site = (id: string) => {
    const s = ds.sites.find((x) => x.id === id);
    if (!s) throw new ApiError(404, "not_found", "Object not found or not accessible");
    return s;
  };
  return {
    mode: "demo",
    dataset: ds,
    getSession: (signal) => delay(() => DEMO_SESSION, 0, signal),
    listSites: (signal) =>
      delay(
        () =>
          coll(ds.sites.map(({ geometries: _g, info: _i, monitoring: _m, limitations: _l, ...summary }) => summary)),
        ms,
        signal,
      ),
    getSite: (id, signal) => delay(() => site(id), ms, signal),
    listObservations: (q, signal) =>
      delay(
        () =>
          coll(
            ds.observations
              .filter((o) => (!q.siteId || o.site_id === q.siteId) && (!q.sensor || o.sensor === q.sensor))
              .sort((a, b) => b.acquired_at.localeCompare(a.acquired_at)),
          ),
        ms,
        signal,
      ),
    getLayers: (siteId, date, signal) => delay(() => (site(siteId), layersFor(ds, siteId, date)), ms, signal),
    getTimeSeries: (siteId, kind, point, signal) =>
      delay(
        () => {
          site(siteId);
          if (kind === "los_displacement") return displacementSeries(ds, siteId, point);
          if (kind === "water_area" || kind === "ndvi_mean") return opticalSeries(ds, siteId, kind);
          return null;
        },
        ms,
        signal,
      ),
    listAnomalies: (siteId, signal) =>
      delay(() => coll(ds.flags.filter((f) => !siteId || f.site_id === siteId)), ms, signal),
    getQuality: (siteId, signal) => delay(() => qualityFor(ds, site(siteId).id)!, ms, signal),
    listJobs: (siteId, signal) => delay(() => coll(ds.jobs.filter((j) => !siteId || j.site_id === siteId)), ms, signal),
    listReports: (siteId, signal) =>
      delay(() => coll(ds.reports.filter((r) => !siteId || r.site_id === siteId)), ms, signal),
    inspect: (siteId, lngLat, signal) => delay(() => inspectAt(ds, siteId, lngLat), 40, signal),
  };
}
