import type {
  AnomalyFlag,
  Collection,
  Job,
  LayerDescriptor,
  Observation,
  QualitySummary,
  Report,
  Session,
  SiteDetail,
  SiteSummary,
  TimeSeries,
} from "./contracts";
import type { InspectResult } from "./mock/generate";

export type { InspectResult };

/** Problem-details style error, shared by both adapters. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public retryable = status >= 500,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface ObservationQuery {
  siteId?: string;
  sensor?: "S1" | "S2";
}

/**
 * The frontend talks only to this interface. The demo adapter serves synthetic data in-process;
 * the HTTP adapter calls same-origin /api/v1 through the Worker. Switching is explicit
 * (VITE_DATA_MODE) and the live adapter never falls back to demo data.
 */
export interface ApiAdapter {
  readonly mode: "demo" | "live";
  getSession(signal?: AbortSignal): Promise<Session>;
  listSites(signal?: AbortSignal): Promise<Collection<SiteSummary>>;
  getSite(id: string, signal?: AbortSignal): Promise<SiteDetail>;
  listObservations(q: ObservationQuery, signal?: AbortSignal): Promise<Collection<Observation>>;
  getLayers(siteId: string, date: string | null, signal?: AbortSignal): Promise<LayerDescriptor[]>;
  getTimeSeries(
    siteId: string,
    kind: TimeSeries["kind"],
    point: [number, number] | null,
    signal?: AbortSignal,
  ): Promise<TimeSeries | null>;
  listAnomalies(siteId: string | null, signal?: AbortSignal): Promise<Collection<AnomalyFlag>>;
  getQuality(siteId: string, signal?: AbortSignal): Promise<QualitySummary>;
  listJobs(siteId: string | null, signal?: AbortSignal): Promise<Collection<Job>>;
  listReports(siteId: string | null, signal?: AbortSignal): Promise<Collection<Report>>;
  inspect(siteId: string, lngLat: [number, number], signal?: AbortSignal): Promise<InspectResult | null>;
}
