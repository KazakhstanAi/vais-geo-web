import { useQueries, useQuery } from "@tanstack/react-query";
import { fromArrayBuffer } from "geotiff";
import type { Raster } from "./grid";
import {
  CoregistrationQc,
  DeliveryReceipt,
  OpticalSource,
  ReferenceCandidates,
  ResearchManifest,
  ScientificQc,
  parseTopsApp,
} from "./manifest";

/**
 * Static delivery of the M1.1 bundle (see docs/RESEARCH_DATA_DELIVERY.md): original COG bytes
 * are served from /research/m11/ and decoded in the browser. There is no fallback of any kind:
 * if a file is missing the UI shows an error, never substitute values.
 */
export const RESEARCH_BASE = "/research/m11/";

export async function decodeCog(buf: ArrayBuffer): Promise<Raster> {
  const tiff = await fromArrayBuffer(buf);
  const img = await tiff.getImage(0); // full resolution; overviews are nearest-sampled and not used
  const bands = (await img.readRasters({ interleave: false })) as unknown as Raster["bands"];
  return { width: img.getWidth(), height: img.getHeight(), bands: [...bands], nodata: img.getGDALNoData() };
}

async function getBytes(file: string): Promise<ArrayBuffer> {
  const res = await fetch(RESEARCH_BASE + file);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return res.arrayBuffer();
}

async function getJson<T>(file: string, schema: { parse: (v: unknown) => T }): Promise<T> {
  const res = await fetch(RESEARCH_BASE + file);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return schema.parse(await res.json());
}

const forever = { staleTime: Infinity, gcTime: Infinity, retry: 1 } as const;

export function useResearchMeta() {
  return useQuery({
    queryKey: ["research", "meta"],
    queryFn: async () => {
      const [manifest, qc, optical, delivery, coreg, candidates, topsXml] = await Promise.all([
        getJson("layer-manifest.json", ResearchManifest),
        getJson("scientific-qc.json", ScientificQc),
        getJson("optical-source.json", OpticalSource),
        getJson("delivery.json", DeliveryReceipt),
        getJson("pilot-coregistration-qc.json", CoregistrationQc),
        getJson("reference-candidates.geojson", ReferenceCandidates),
        fetch(RESEARCH_BASE + "pilot-topsApp.xml").then((r) => (r.ok ? r.text() : "")),
      ]);
      return { manifest, qc, optical, delivery, coreg, candidates, tops: parseTopsApp(topsXml) };
    },
    ...forever,
  });
}
export type ResearchMeta = NonNullable<ReturnType<typeof useResearchMeta>["data"]>;

/** Decoded rasters keyed by file name; loaded in parallel and cached for the session. */
export function useResearchRasters(files: string[], enabled: boolean) {
  const results = useQueries({
    queries: files.map((file) => ({
      queryKey: ["research", "cog", file],
      queryFn: async () => decodeCog(await getBytes(file)),
      enabled,
      ...forever,
    })),
  });
  const rasters: Record<string, Raster> = {};
  results.forEach((r, i) => {
    if (r.data) rasters[files[i]!] = r.data;
  });
  return {
    rasters,
    loading: results.filter((r) => r.isLoading).length,
    errors: results.flatMap((r, i) => (r.error ? [`${files[i]}: ${(r.error as Error).message}`] : [])),
  };
}
