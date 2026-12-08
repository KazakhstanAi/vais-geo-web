import { useQuery } from "@tanstack/react-query";
import { getApi } from "./client";
import type { TimeSeries } from "./contracts";

const MIN = 60_000;

export const useSession = () =>
  useQuery({ queryKey: ["session"], queryFn: ({ signal }) => getApi().getSession(signal), staleTime: 5 * MIN });
export const useSites = () =>
  useQuery({ queryKey: ["sites"], queryFn: ({ signal }) => getApi().listSites(signal), staleTime: 5 * MIN });
export const useSite = (id: string | null) =>
  useQuery({
    queryKey: ["site", id],
    queryFn: ({ signal }) => getApi().getSite(id!, signal),
    enabled: !!id,
    staleTime: 5 * MIN,
  });
export const useObservations = (siteId?: string, sensor?: "S1" | "S2") =>
  useQuery({
    queryKey: ["observations", siteId ?? "all", sensor ?? "all"],
    queryFn: ({ signal }) => getApi().listObservations({ siteId, sensor }, signal),
    staleTime: 5 * MIN,
  });
export const useLayers = (siteId: string | null, date: string | null) =>
  useQuery({
    queryKey: ["layers", siteId, date],
    queryFn: ({ signal }) => getApi().getLayers(siteId!, date, signal),
    enabled: !!siteId,
    staleTime: 10 * MIN,
    placeholderData: (prev) => prev,
  });
export const useTimeSeries = (siteId: string | null, kind: TimeSeries["kind"], point: [number, number] | null = null) =>
  useQuery({
    queryKey: ["series", siteId, kind, point?.map((v) => v.toFixed(5)).join(",") ?? "agg"],
    queryFn: ({ signal }) => getApi().getTimeSeries(siteId!, kind, point, signal),
    enabled: !!siteId,
    staleTime: 10 * MIN,
  });
export const useAnomalies = (siteId: string | null = null) =>
  useQuery({
    queryKey: ["anomalies", siteId ?? "all"],
    queryFn: ({ signal }) => getApi().listAnomalies(siteId, signal),
    staleTime: 30_000,
  });
export const useQuality = (siteId: string | null) =>
  useQuery({
    queryKey: ["quality", siteId],
    queryFn: ({ signal }) => getApi().getQuality(siteId!, signal),
    enabled: !!siteId,
    staleTime: 5 * MIN,
  });
export const useJobs = (siteId: string | null = null) =>
  useQuery({
    queryKey: ["jobs", siteId ?? "all"],
    queryFn: ({ signal }) => getApi().listJobs(siteId, signal),
    staleTime: MIN,
  });
export const useReports = (siteId: string | null = null) =>
  useQuery({
    queryKey: ["reports", siteId ?? "all"],
    queryFn: ({ signal }) => getApi().listReports(siteId, signal),
    staleTime: 5 * MIN,
  });
