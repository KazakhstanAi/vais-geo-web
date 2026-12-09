import {
  AttributionControl,
  Map as MLMap,
  NavigationControl,
  ScaleControl,
  setWorkerUrl,
  type StyleSpecification,
} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { LayerDescriptor, LayerKind, SiteSummary } from "../api/contracts";
import { resolvedTheme, usePrefs } from "../state/prefs";
import { flagIcon, renderSynthetic } from "./synthetic";

setWorkerUrl(workerUrl);

export interface LayerUiState {
  visible: boolean;
  opacity: number;
}

/** Bottom → top drawing order for data layers. */
export const RASTER_ORDER: LayerKind[] = [
  "s2.truecolor",
  "s2.falsecolor",
  "s2.ndvi",
  "s2.ndwi",
  "s2.mndwi",
  "s2.water_mask",
  "s1.amplitude",
  "change.surface",
  "insar.coherence",
  "insar.uncertainty",
  "insar.los_velocity",
  "insar.los_displacement",
  "insar.velocity_change",
];

export const POINT_COLORS = ["#c3a8ff", "#e3866b", "#5fb3a1", "#e0c35a", "#8fb8ff"];

const BASEMAPS = {
  light: import.meta.env.VITE_BASEMAP_LIGHT ?? "https://tiles.openfreemap.org/styles/positron",
  dark: import.meta.env.VITE_BASEMAP_DARK ?? "https://tiles.openfreemap.org/styles/dark",
};

const KZ_CENTER: [number, number] = [67.1, 47.9];

function blankStyle(bg: string): StyleSpecification {
  return {
    version: 8,
    sources: {},
    layers: [{ id: "background", type: "background", paint: { "background-color": bg } }],
  };
}

async function loadStyle(url: string, bg: string): Promise<StyleSpecification> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as StyleSpecification;
  } catch {
    // Basemap unavailable: keep working with a plain background; data layers still render.
    return blankStyle(bg);
  } finally {
    clearTimeout(timer);
  }
}

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#888";
}

type Corners = [[number, number], [number, number], [number, number], [number, number]];

/** Generic georeferenced image (e.g. a decoded research COG rendered to a data URL). */
export interface ImageOverlay {
  id: string;
  url: string;
  coordinates: Corners;
  opacity: number;
  /** Nearest-neighbour resampling keeps scientific pixels unblended. */
  nearest?: boolean;
}

/** Generic GeoJSON overlay; `layers` are MapLibre layer specs without `source`. */
export interface VectorOverlay {
  id: string;
  data: GeoJSON.FeatureCollection;
  layers: ({ id: string; type: string } & Record<string, unknown>)[];
}

export interface MapViewProps {
  sites: SiteSummary[];
  selectedSiteId: string | null;
  layers: LayerDescriptor[];
  layerState: Partial<Record<LayerKind, LayerUiState>>;
  focus: { key: string; center: [number, number]; zoom: number; bounds?: [number, number, number, number] } | null;
  points?: [number, number][];
  interactive?: boolean;
  ariaLabel: string;
  onSiteClick?: (id: string) => void;
  onMapClick?: (lngLat: [number, number]) => void;
  onFlagClick?: (id: string) => void;
  onCursor?: (lngLat: [number, number] | null) => void;
  onReady?: (map: MLMap | null) => void;
  fallback?: string;
  overlays?: ImageOverlay[];
  vectors?: VectorOverlay[];
  /** Attribution text; read once when the map is created. */
  attribution?: string;
}

export function MapView(props: MapViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const urls = useRef(new Map<string, string>());
  const styleReady = useRef(false);
  const overlayIds = useRef(new Set<string>());
  const vectorIds = useRef(new Set<string>());
  const [failed, setFailed] = useState(false);
  const basemap = usePrefs((s) => s.basemap);
  const themePref = usePrefs((s) => s.theme);
  const theme = resolvedTheme(themePref);

  // create once
  useEffect(() => {
    if (!container.current) return;
    let map: MLMap;
    try {
      map = new MLMap({
        container: container.current,
        style: blankStyle(cssVar("--map-frame")),
        center: KZ_CENTER,
        zoom: 5.2,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
      });
    } catch {
      setFailed(true);
      return;
    }
    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new ScaleControl({ unit: "metric" }), "bottom-right");
    map.addControl(
      new AttributionControl({
        compact: true,
        customAttribution: propsRef.current.attribution ?? "VAIS GeoAI · synthetic demonstration layers",
      }),
      "bottom-right",
    );
    map.on("style.load", () => {
      styleReady.current = true;
      urls.current.clear();
      overlayIds.current.clear();
      vectorIds.current.clear();
      sync(map);
      // start with the attribution collapsed; it stays reachable via the (i) button
      map.getContainer().querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
    });
    map.on("click", (e) => {
      const p = propsRef.current;
      const hits = map.queryRenderedFeatures(e.point, {
        layers: ["vais:sites", "vais:flags"].filter((id) => map.getLayer(id)),
      });
      const site = hits.find((h) => h.layer.id === "vais:sites");
      const flag = hits.find((h) => h.layer.id === "vais:flags");
      if (flag && p.onFlagClick) return p.onFlagClick(String(flag.properties.id));
      if (site && p.onSiteClick && site.properties.id !== p.selectedSiteId)
        return p.onSiteClick(String(site.properties.id));
      p.onMapClick?.([e.lngLat.lng, e.lngLat.lat]);
    });
    let raf = 0;
    map.on("mousemove", (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => propsRef.current.onCursor?.([e.lngLat.lng, e.lngLat.lat]));
      const hover = ["vais:sites", "vais:flags"].some(
        (id) => map.getLayer(id) && map.queryRenderedFeatures(e.point, { layers: [id] }).length,
      );
      map.getCanvas().style.cursor = hover ? "pointer" : "crosshair";
    });
    map.on("mouseout", () => propsRef.current.onCursor?.(null));
    propsRef.current.onReady?.(map);
    return () => {
      propsRef.current.onReady?.(null);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // basemap / theme
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    let cancelled = false;
    const bg = cssVar("--map-frame");
    (basemap === "osm"
      ? loadStyle(theme === "dark" ? BASEMAPS.dark : BASEMAPS.light, bg)
      : Promise.resolve(blankStyle(bg))
    ).then((style) => {
      if (cancelled) return;
      styleReady.current = false;
      map.setStyle(style, { diff: false });
    });
    return () => {
      cancelled = true;
    };
  }, [basemap, theme]);

  // data changes
  useEffect(() => {
    const map = mapRef.current;
    // isStyleLoaded() is false while basemap tiles load; track style readiness ourselves
    if (map && styleReady.current) sync(map);
  });

  // focus
  const focusKey = props.focus?.key;
  useEffect(() => {
    const map = mapRef.current;
    const f = propsRef.current.focus;
    if (!map || !f) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (f.bounds) {
      map.fitBounds(f.bounds, { padding: 40, duration: reduced ? 0 : 900 });
      return;
    }
    map.flyTo({ center: f.center, zoom: f.zoom, duration: reduced ? 0 : 900 });
  }, [focusKey]);

  function sync(map: MLMap) {
    const p = propsRef.current;
    const ensureImageLayer = (
      kind: string,
      url: string | null,
      coords: [number, number][],
      opacity: number,
      nearest = false,
    ) => {
      const src = `vais-src:${kind}`;
      const lyr = `vais:${kind}`;
      if (!url) {
        if (map.getLayer(lyr)) map.removeLayer(lyr);
        if (map.getSource(src)) map.removeSource(src);
        urls.current.delete(src);
        return;
      }
      const coordinates = coords as [[number, number], [number, number], [number, number], [number, number]];
      const existing = map.getSource(src) as
        { updateImage?: (o: { url: string; coordinates: typeof coordinates }) => void } | undefined;
      if (existing) {
        if (urls.current.get(src) !== url) existing.updateImage?.({ url, coordinates });
      } else {
        map.addSource(src, { type: "image", url, coordinates });
        map.addLayer({
          id: lyr,
          type: "raster",
          source: src,
          paint: { "raster-fade-duration": 0, "raster-resampling": nearest ? "nearest" : "linear" },
        });
      }
      urls.current.set(src, url);
      map.setPaintProperty(lyr, "raster-opacity", opacity);
    };
    const resolveUrl = (d: LayerDescriptor["render"] | null | undefined) =>
      d?.type === "image" ? (d.url.startsWith("synthetic://") ? renderSynthetic(d.url) : d.url) : null;

    let hatch: LayerDescriptor["validity"] = null;
    for (const kind of RASTER_ORDER) {
      const d = p.layers.find((l) => l.kind === kind);
      const st = p.layerState[kind];
      const want = !!d && !!st?.visible;
      if (want && d.render.type === "raster") {
        // live mode: XYZ tiles from same-origin /tiles
        const src = `vais-src:${kind}`;
        if (urls.current.get(src) !== d.render.tiles) {
          if (map.getLayer(`vais:${kind}`)) map.removeLayer(`vais:${kind}`);
          if (map.getSource(src)) map.removeSource(src);
          map.addSource(src, {
            type: "raster",
            tiles: [d.render.tiles],
            tileSize: d.render.tile_size,
            bounds: d.render.bounds,
          });
          map.addLayer({ id: `vais:${kind}`, type: "raster", source: src });
          urls.current.set(src, d.render.tiles);
        }
        map.setPaintProperty(`vais:${kind}`, "raster-opacity", st.opacity);
      } else {
        ensureImageLayer(
          kind,
          want ? resolveUrl(d.render) : null,
          d?.render.type === "image" ? d.render.coordinates : [],
          st?.opacity ?? 1,
        );
      }
      if (want && d.validity && !hatch) hatch = d.validity;
    }
    ensureImageLayer("hatch", resolveUrl(hatch), hatch?.type === "image" ? hatch.coordinates : [], 1, true);

    // generic image overlays (research mode)
    const wantOverlays = new Set((p.overlays ?? []).map((o) => o.id));
    for (const id of overlayIds.current) if (!wantOverlays.has(id)) ensureImageLayer(id, null, [], 1);
    for (const o of p.overlays ?? []) ensureImageLayer(o.id, o.url, o.coordinates, o.opacity, o.nearest);
    overlayIds.current = wantOverlays;

    // generic vector overlays (research mode)
    const wantVectors = new Set((p.vectors ?? []).map((v) => v.id));
    for (const id of vectorIds.current) if (!wantVectors.has(id)) setGeo(map, id, null, () => {});
    for (const v of p.vectors ?? [])
      setGeo(map, v.id, v.data, () => {
        for (const l of v.layers) map.addLayer({ ...l, source: `vais-src:${v.id}` } as never);
      });
    vectorIds.current = wantVectors;

    // vectors: AOIs
    const aoi = p.layers.find((l) => l.kind === "aoi.boundary");
    const aoiOn = p.layerState["aoi.boundary"]?.visible ?? true;
    setGeo(map, "aoi", aoi && aoiOn && aoi.render.type === "geojson" ? aoi.render.data : null, () => {
      const geo = cssVar("--geo-text");
      const muted = cssVar("--muted");
      map.addLayer({
        id: "vais:aoi-line",
        type: "line",
        source: "vais-src:aoi",
        filter: ["!=", ["geometry-type"], "Point"],
        paint: {
          "line-color": ["match", ["get", "role"], "facility_boundary", geo, muted],
          "line-width": ["match", ["get", "role"], "facility_boundary", 2, 1.2],
          "line-dasharray": [
            "match",
            ["get", "role"],
            "analysis_aoi",
            ["literal", [4, 3]],
            "reference_area",
            ["literal", [1, 2]],
            ["literal", [1, 0]],
          ],
        },
      });
    });

    // flags
    const flags = p.layers.find((l) => l.kind === "anomaly.flags");
    const flagsOn = p.layerState["anomaly.flags"]?.visible ?? true;
    if (!map.hasImage("flag-stat")) {
      const fc = cssVar("--st-flag");
      const fg = cssVar("--fg");
      const add = (id: string, img: ImageData | null) => img && map.addImage(id, img, { pixelRatio: 2 });
      add("flag-stat", flagIcon("triangle", fc, "#1b1200", false));
      add("flag-if", flagIcon("diamond", fc, "#1b1200", false));
      add("flag-stat-done", flagIcon("triangle", "transparent", fg, true));
      add("flag-if-done", flagIcon("diamond", "transparent", fg, true));
    }
    setGeo(map, "flags", flags && flagsOn && flags.render.type === "geojson" ? flags.render.data : null, () =>
      map.addLayer({
        id: "vais:flags",
        type: "symbol",
        source: "vais-src:flags",
        layout: {
          "icon-image": [
            "concat",
            ["case", ["==", ["get", "method"], "isolation_forest"], "flag-if", "flag-stat"],
            ["case", ["==", ["get", "state"], "reviewed"], "-done", ""],
          ],
          "icon-allow-overlap": true,
        },
      }),
    );

    // inspected points
    setGeo(
      map,
      "points",
      p.points?.length
        ? {
            type: "FeatureCollection",
            features: p.points.map((c, i) => ({
              type: "Feature",
              geometry: { type: "Point", coordinates: c },
              properties: { i },
            })),
          }
        : null,
      () =>
        map.addLayer({
          id: "vais:points",
          type: "circle",
          source: "vais-src:points",
          paint: {
            "circle-radius": 6,
            "circle-color": [
              "match",
              ["get", "i"],
              0,
              POINT_COLORS[0]!,
              1,
              POINT_COLORS[1]!,
              2,
              POINT_COLORS[2]!,
              3,
              POINT_COLORS[3]!,
              POINT_COLORS[4]!,
            ],
            "circle-stroke-width": 2,
            "circle-stroke-color": "#000",
          },
        }),
    );

    // site markers
    const siteFc: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: p.sites
        .filter((s) => s.location?.geometry?.type === "Point")
        .map((s) => ({
          type: "Feature",
          geometry: s.location!.geometry as GeoJSON.Point,
          properties: {
            id: s.id,
            status: s.status,
            name: s.name.en,
            selected: s.id === p.selectedSiteId,
            synthetic: s.is_synthetic,
          },
        })),
    };
    setGeo(map, "sites", siteFc, () => {
      const c = (v: string) => cssVar(v);
      const color: unknown = [
        "match",
        ["get", "status"],
        "flagged_for_review",
        c("--st-flag"),
        "no_anomaly_detected",
        c("--st-clear"),
        "insufficient_data",
        c("--st-insufficient"),
        "processing_pending",
        c("--st-pending"),
        "data_outdated",
        c("--st-outdated"),
        c("--st-unavailable"),
      ];
      map.addLayer({
        id: "vais:sites",
        type: "circle",
        source: "vais-src:sites",
        paint: {
          "circle-radius": ["case", ["get", "selected"], 9, 6],
          "circle-color": color as never,
          "circle-opacity": [
            "match",
            ["get", "status"],
            ["insufficient_data", "measurement_unavailable", "data_outdated"],
            0.15,
            1,
          ],
          "circle-stroke-color": ["case", ["get", "selected"], cssVar("--fg"), color as never],
          "circle-stroke-width": ["case", ["get", "selected"], 3, 2],
        },
      });
      if (map.getStyle().glyphs) {
        map.addLayer({
          id: "vais:site-labels",
          type: "symbol",
          source: "vais-src:sites",
          layout: {
            "text-field": ["get", "name"],
            "text-size": 12,
            "text-offset": [0, 1.3],
            "text-anchor": "top",
            "text-font": ["Noto Sans Regular"],
          },
          paint: { "text-color": cssVar("--fg"), "text-halo-color": cssVar("--bg"), "text-halo-width": 1.5 },
        });
      }
    });

    // enforce order on top of basemap
    for (const id of [
      ...RASTER_ORDER.map((k) => `vais:${k}`),
      "vais:hatch",
      ...(p.overlays ?? []).map((o) => `vais:${o.id}`),
      ...(p.vectors ?? []).flatMap((v) => v.layers.map((l) => l.id)),
      "vais:aoi-line",
      "vais:flags",
      "vais:points",
      "vais:sites",
      "vais:site-labels",
    ])
      if (map.getLayer(id)) map.moveLayer(id);
  }

  return (
    <>
      <div ref={container} className="map-canvas" role="region" aria-label={props.ariaLabel} />
      {failed && (
        <div className="map-fallback">{props.fallback ?? "WebGL is not available; the map cannot be displayed."}</div>
      )}
    </>
  );
}

function setGeo(map: MLMap, name: string, data: GeoJSON.FeatureCollection | null, addLayers: () => void) {
  const src = `vais-src:${name}`;
  const existing = map.getSource(src) as { setData?: (d: GeoJSON.FeatureCollection) => void } | undefined;
  if (!data) {
    for (const l of map.getStyle().layers ?? []) if ("source" in l && l.source === src) map.removeLayer(l.id);
    if (existing) map.removeSource(src);
    return;
  }
  if (existing) {
    existing.setData?.(data);
    // site marker colours depend on selection only via properties, so setData is enough
    return;
  }
  map.addSource(src, { type: "geojson", data });
  addLayers();
}

/** Composite the current map view with a provenance footer and download it as PNG. */
export function exportMapPng(map: MLMap, footer: string[], filename: string) {
  map.once("render", () => {
    const src = map.getCanvas();
    const out = document.createElement("canvas");
    const pad = 18 * footer.length + 14;
    out.width = src.width;
    out.height = src.height + pad * devicePixelRatio;
    const ctx = out.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(src, 0, 0);
    ctx.fillStyle = "#100b1d";
    ctx.fillRect(0, src.height, out.width, out.height - src.height);
    ctx.fillStyle = "#f2edf9";
    ctx.font = `${12 * devicePixelRatio}px sans-serif`;
    footer.forEach((line, i) =>
      ctx.fillText(line, 10 * devicePixelRatio, src.height + 18 * (i + 1) * devicePixelRatio),
    );
    const a = document.createElement("a");
    a.href = out.toDataURL("image/png");
    a.download = filename;
    a.click();
  });
  map.triggerRepaint();
}
