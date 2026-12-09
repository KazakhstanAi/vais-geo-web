import type { Map as MLMap } from "maplibre-gl";
import {
  ChevronDown,
  ChevronUp,
  Download,
  HelpCircle,
  Info,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  X,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Loading } from "../components/data";
import { useFormat } from "../components/format";
import { PanelResize } from "../components/PanelResize";
import { useT, type Dict } from "../i18n";
import { colorAt, rgbCss } from "../lib/colormaps";
import { daysBetween } from "../lib/dates";
import { formatCoord } from "../lib/geo";
import { exportMapPng, MapView, type ImageOverlay, type VectorOverlay } from "../map/MapView";
import { RESEARCH_BASE, useResearchMeta, useResearchRasters, type ResearchMeta } from "../research/data";
import {
  cellAt,
  cellCenter,
  cellSizeMetres,
  classifyMeasurementQuality,
  classifyRegistration,
  gridCorners,
  gridFromGeotransform,
  maskedValues,
  maskOutline,
  measurementQualitySummary,
  median,
  percentile,
  registrationPoints,
  renderRgba,
  renderThreshold,
  sample,
  THRESHOLD_COLOR,
  thresholdStats,
  type Grid,
  type Raster,
} from "../research/grid";
import {
  RESEARCH_GROUPS,
  RESEARCH_LAYERS,
  SCL_CLASSES,
  THRESHOLD_RANGE,
  layerByKey,
  type ResearchLayerSpec,
} from "../research/layers";
import { limitationCode } from "../research/limitations";
import { usePrefs } from "../state/prefs";
import { ModeSwitch } from "./ModeSwitch";

interface UiLayer {
  visible: boolean;
  opacity: number;
}
type LayerState = Record<string, UiLayer>;

const THRESHOLD_KEY = "threshold";
const DEFAULT_STATE = RESEARCH_LAYERS.filter((l) => l.defaultOn)
  .map((l) => (l.defaultOpacity ? `${l.key}@${Math.round(l.defaultOpacity * 100)}` : l.key))
  .join(",");

function parseState(s: string): LayerState {
  const out: LayerState = {};
  for (const part of s.split(",").filter(Boolean)) {
    const [k, o] = part.split("@");
    if (!k || (!layerByKey(k) && k !== THRESHOLD_KEY)) continue;
    out[k] = { visible: true, opacity: o ? Math.max(0, Math.min(100, Number(o))) / 100 : 1 };
  }
  return out;
}
const serializeState = (st: LayerState) =>
  Object.entries(st)
    .filter(([, v]) => v.visible)
    .map(([k, v]) => (v.opacity < 1 ? `${k}@${Math.round(v.opacity * 100)}` : k))
    .join(",");

const URL_CACHE = new Map<string, string>();
function toDataUrl(cacheKey: string, rgba: Uint8ClampedArray, w: number, h: number): string | null {
  const hit = URL_CACHE.get(cacheKey);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.putImageData(new ImageData(rgba as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0);
  const url = c.toDataURL("image/png");
  URL_CACHE.set(cacheKey, url);
  return url;
}

/** CSS gradient sampled in ascending value order, whatever the domain orientation. */
function rampCss(spec: ResearchLayerSpec, domain: [number, number]): string | null {
  const R = spec.render;
  if (R.type !== "continuous" && R.type !== "cyclic") return null;
  const lo = Math.min(...domain);
  const hi = Math.max(...domain);
  const log = R.type === "continuous" && R.scale === "log";
  const stops = Array.from({ length: 11 }, (_, i) => {
    const v = lo + ((hi - lo) * i) / 10;
    const d: [number, number] = log ? [Math.log10(domain[0]), Math.log10(domain[1])] : domain;
    const lv = log ? Math.log10(lo * Math.pow(hi / lo, i / 10)) : v;
    return rgbCss(colorAt(R.colormap, lv, d));
  });
  return `linear-gradient(to right, ${stops.join(", ")})`;
}

const fmtPi = (v: number) => (Math.abs(Math.abs(v) - Math.PI) < 1e-9 ? (v < 0 ? "−π" : "+π") : String(v));

export default function ResearchExplorer() {
  const t = useT();
  const r = t.researchMode;
  const f = useFormat();
  const coordFormat = usePrefs((s) => s.coordFormat);
  const basemap = usePrefs((s) => s.basemap);
  const setBasemap = usePrefs((s) => s.setBasemap);
  const panels = usePrefs((s) => s.panels);
  const setPanels = usePrefs((s) => s.setPanels);
  const [params, setParams] = useSearchParams();
  const update = (patch: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const n = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) v === null || v === "" ? n.delete(k) : n.set(k, v);
        return n;
      },
      { replace: true },
    );

  const [layerState, setLayerState] = useState<LayerState>(() => parseState(params.get("rl") ?? DEFAULT_STATE));
  const thParam = Number(params.get("th"));
  const [threshold, setThreshold] = useState<number>(
    Number.isFinite(thParam) && thParam >= THRESHOLD_RANGE.min && thParam <= THRESHOLD_RANGE.max
      ? thParam
      : THRESHOLD_RANGE.initial,
  );
  const [info, setInfo] = useState<string | null>(null);
  const [cursor, setCursor] = useState<[number, number] | null>(null);
  const [inspect, setInspect] = useState<[number, number] | null>(null);
  const [legendCollapsed, setLegendCollapsed] = useState(
    () => typeof matchMedia !== "undefined" && matchMedia("(max-width: 900px)").matches,
  );
  const mapRef = useRef<MLMap | null>(null);

  const meta = useResearchMeta();
  const files = useMemo(() => RESEARCH_LAYERS.map((l) => l.file), []);
  const { rasters, loading, errors } = useResearchRasters(files, true);

  const grid: Grid | null = useMemo(() => {
    const it = meta.data?.manifest.items[0];
    return it ? gridFromGeotransform(it.geotransform, it.shape) : null;
  }, [meta.data]);
  const corners = grid ? gridCorners(grid) : null;

  const roi = rasters["analysis_roi_mask.tif"];
  const valid = rasters["valid_mask.tif"];
  const coh = rasters["coherence.tif"];
  const phsig = rasters["filtered_phase_coherence.tif"];

  const ampDomain = useMemo<[number, number] | null>(() => {
    const a = rasters["sar_amplitude.tif"];
    if (!a) return null;
    const v = maskedValues(a.bands[0]!, null, a.nodata);
    return [percentile(v, 2), percentile(v, 98)];
  }, [rasters]);

  const stats = useMemo(() => {
    if (!coh || !roi || !valid) return null;
    return {
      th: thresholdStats(coh.bands[0]!, roi.bands[0]!, valid.bands[0]!, threshold),
      cohMedian: median(maskedValues(coh.bands[0]!, roi.bands[0]!, coh.nodata)),
      phsigMedian: phsig ? median(maskedValues(phsig.bands[0]!, roi.bands[0]!, phsig.nodata)) : null,
    };
  }, [coh, roi, valid, phsig, threshold]);

  const mq = rasters["measurement_quality_mask.tif"];
  const mqSummary = mq ? measurementQualitySummary(mq) : null;

  const domainOf = (spec: ResearchLayerSpec): [number, number] | null => {
    const R = spec.render;
    if (spec.key === "amplitude") return ampDomain;
    return R.type === "continuous" || R.type === "cyclic" || R.type === "rgb" ? R.domain : null;
  };

  /* ---------------------------------------------------------------- overlays */
  const overlays: ImageOverlay[] = [];
  if (corners) {
    for (const spec of RESEARCH_LAYERS) {
      const st = layerState[spec.key];
      const ras = rasters[spec.file];
      if (!st?.visible || !ras || spec.render.type === "vector") continue;
      const dom = domainOf(spec) ?? undefined;
      const key = `${spec.key}|${dom?.join(",") ?? ""}`;
      const url = toDataUrl(key, renderRgba(spec, ras, { domain: dom }), ras.width, ras.height);
      if (url)
        overlays.push({ id: `research:${spec.key}`, url, coordinates: corners, opacity: st.opacity, nearest: true });
    }
    const ts = layerState[THRESHOLD_KEY];
    if (ts?.visible && coh && roi && valid) {
      const url = toDataUrl(
        `threshold|${threshold}`,
        renderThreshold(coh.bands[0]!, roi.bands[0]!, valid.bands[0]!, threshold),
        coh.width,
        coh.height,
      );
      if (url)
        overlays.push({ id: "research:threshold", url, coordinates: corners, opacity: ts.opacity, nearest: true });
    }
  }

  const roiOutline = useMemo(() => (roi && grid ? maskOutline(roi.bands[0]!, grid) : null), [roi, grid]);
  const regPoints = useMemo(
    () =>
      rasters["registration_assessment_points.tif"] && grid
        ? registrationPoints(rasters["registration_assessment_points.tif"], grid)
        : null,
    [rasters, grid],
  );

  const vectors: VectorOverlay[] = [];
  if (layerState.roi?.visible && roiOutline)
    vectors.push({
      id: "research-roi",
      data: { type: "FeatureCollection", features: [roiOutline] },
      layers: [
        {
          id: "research-roi-halo",
          type: "line",
          paint: { "line-color": "#000000", "line-width": 3.5, "line-opacity": 0.45 },
        },
        {
          id: "research-roi-line",
          type: "line",
          paint: { "line-color": "#ffffff", "line-width": 1.6, "line-dasharray": [3, 2] },
        },
      ],
    });
  if (layerState.reference_candidates?.visible && meta.data)
    vectors.push({
      id: "research-candidates",
      data: meta.data.candidates as unknown as GeoJSON.FeatureCollection,
      layers: [
        {
          id: "research-candidates-line",
          type: "line",
          paint: { "line-color": "#5fb3a1", "line-width": 1.4, "line-dasharray": [1, 1.5] },
        },
      ],
    });
  if (layerState.registration_points?.visible && regPoints)
    vectors.push({
      id: "research-reg",
      data: regPoints,
      layers: [
        {
          id: "research-reg-pts",
          type: "circle",
          paint: {
            "circle-radius": 5,
            "circle-color": ["match", ["get", "cls"], "ncc_qualified", "#ffffff", "rgba(0,0,0,0)"],
            "circle-stroke-color": ["match", ["get", "cls"], "ncc_qualified", "#000000", "#ffffff"],
            "circle-stroke-width": 2,
          },
        },
      ],
    });

  const setLayer = (key: string, patch: Partial<UiLayer>) => {
    const cur = layerState[key] ?? { visible: false, opacity: 1 };
    const next = { ...layerState, [key]: { ...cur, ...patch } };
    setLayerState(next);
    update({ rl: serializeState(next) });
  };

  const focus = useMemo(
    () =>
      grid
        ? {
            key: "research-m11",
            center: cellCenter(grid, grid.height / 2, grid.width / 2),
            zoom: 11.9,
            bounds: [grid.x0, grid.y0 + grid.height * grid.dy, grid.x0 + grid.width * grid.dx, grid.y0] as [
              number,
              number,
              number,
              number,
            ],
          }
        : null,
    [grid],
  );

  const onExport = () => {
    if (!mapRef.current || !meta.data) return;
    const visible = RESEARCH_LAYERS.filter((l) => layerState[l.key]?.visible).map(
      (l) => r.title[l.key as keyof typeof r.title],
    );
    exportMapPng(
      mapRef.current,
      [
        `VAIS GeoAI · ${r.site} · ${visible.join(", ")}`,
        `${meta.data.manifest.snapshot_id} · S1 2025-08-18 / 2025-08-30 · S2 2025-08-19 · ${r.exportLine}`,
        r.attribution,
      ],
      `EXPERIMENTAL_vais-geo_altyntau-m11_${meta.data.manifest.snapshot_id}.png`,
    );
  };

  const visibleLegends = RESEARCH_LAYERS.filter((l) => layerState[l.key]?.visible);
  const thVisible = !!layerState[THRESHOLD_KEY]?.visible;

  return (
    <div
      className={`explorer research-mode${panels.leftCollapsed ? " left-collapsed" : ""}${panels.rightCollapsed ? " right-collapsed" : ""}`}
      style={{ "--left-w": `${panels.leftW}px`, "--right-w": `${panels.rightW}px` } as React.CSSProperties}
    >
      {/* ------------------------------------------------ left: layers */}
      <aside id="ex-left" className="ex-left" aria-label={r.layers}>
        <div className="ex-head">
          <h3>{r.layers}</h3>
          <button
            className="icon-btn collapse-btn"
            aria-label={t.explorer.collapsePanel}
            aria-controls="ex-left"
            aria-expanded="true"
            title={t.explorer.collapsePanel}
            onClick={() => setPanels({ leftCollapsed: true })}
          >
            <PanelLeftClose size={16} />
          </button>
        </div>
        <section className="ex-section">
          <ModeSwitch mode="research" />
        </section>
        <section className="ex-section research-banner" role="note" aria-label={r.banner}>
          <span className="chip chip-research">{r.chip}</span>
          <strong>{r.banner}</strong>
          <p className="small">{r.bannerText}</p>
        </section>
        <section className="ex-section">
          {meta.isLoading && <Loading />}
          {meta.error && (
            <div className="state-box" role="alert">
              <strong>{r.error}</strong>
              <span className="small mono">{(meta.error as Error).message}</span>
            </div>
          )}
          {errors.length > 0 && (
            <div className="state-box" role="alert">
              <strong>{r.error}</strong>
              {errors.map((e) => (
                <span key={e} className="small mono">
                  {e}
                </span>
              ))}
            </div>
          )}
          {loading > 0 && !meta.isLoading && (
            <p className="small muted" aria-live="polite">
              {r.loading} ({files.length - loading}/{files.length})
            </p>
          )}
          {meta.data &&
            RESEARCH_GROUPS.map((g) => (
              <div key={g}>
                <div className="layer-group-title">{r.groups[g]}</div>
                {RESEARCH_LAYERS.filter((l) => l.group === g).map((spec) => (
                  <ResearchLayerRow
                    key={spec.key}
                    spec={spec}
                    st={layerState[spec.key]}
                    loaded={!!rasters[spec.file]}
                    info={info === spec.key}
                    onInfo={() => setInfo(info === spec.key ? null : spec.key)}
                    onChange={(p) => setLayer(spec.key, p)}
                    meta={meta.data}
                  />
                ))}
                {g === "masks" && (
                  <div className="layer-item">
                    <div className="row">
                      <label>
                        <input
                          type="checkbox"
                          checked={thVisible}
                          onChange={(e) => setLayer(THRESHOLD_KEY, { visible: e.target.checked })}
                        />
                        {r.title.threshold}
                      </label>
                    </div>
                  </div>
                )}
              </div>
            ))}
        </section>
        <section className="ex-section">
          <label className="field">
            {t.explorer.basemap}
            <select className="select" value={basemap} onChange={(e) => setBasemap(e.target.value as "osm" | "none")}>
              <option value="osm">{t.explorer.basemapOsm}</option>
              <option value="none">{t.explorer.basemapNone}</option>
            </select>
          </label>
        </section>
        <PanelResize side="left" label={t.explorer.resizePanel} />
      </aside>

      {/* ------------------------------------------------ map */}
      <div className="ex-map">
        {panels.leftCollapsed && (
          <button
            className="btn btn-sm panel-reopen map-overlay"
            style={{ left: 10 }}
            aria-controls="ex-left"
            aria-expanded="false"
            onClick={() => setPanels({ leftCollapsed: false })}
          >
            <PanelLeftOpen size={14} /> {r.layers}
          </button>
        )}
        {panels.rightCollapsed && (
          <button
            className="btn btn-sm panel-reopen map-overlay"
            style={{ right: 56 }}
            aria-controls="ex-right"
            aria-expanded="false"
            onClick={() => setPanels({ rightCollapsed: false })}
          >
            <PanelRightOpen size={14} /> {t.explorer.panelRight}
          </button>
        )}
        <MapView
          ariaLabel={`${t.explorer.mapLabel} — ${r.banner}`}
          sites={[]}
          selectedSiteId={null}
          layers={[]}
          layerState={{}}
          focus={focus}
          overlays={overlays}
          vectors={vectors}
          attribution={r.attribution}
          points={inspect ? [inspect] : []}
          onMapClick={(ll) => {
            setInspect(ll);
            // keep the point panel and legend from overlapping on narrow maps
            if ((mapRef.current?.getContainer().clientWidth ?? 0) < 820) setLegendCollapsed(true);
          }}
          onCursor={setCursor}
          onReady={(m) => (mapRef.current = m)}
        />
        <div className="map-overlay map-tools" style={{ left: panels.leftCollapsed ? 120 : 10, top: 10 }}>
          <span className="chip chip-research map-chip">{r.chip}</span>
          <button className="btn btn-ghost btn-sm" onClick={onExport} title={t.explorer.exportPng}>
            <Download size={14} /> PNG
          </button>
        </div>
        {(visibleLegends.length > 0 || thVisible) && (
          <div className="map-overlay legend-stack" role="region" aria-label={t.explorer.legend}>
            <button
              className="btn btn-ghost btn-sm"
              style={{ justifySelf: "start", padding: 0 }}
              aria-expanded={!legendCollapsed}
              onClick={() => setLegendCollapsed((c) => !c)}
            >
              {legendCollapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />} {t.explorer.legend} (
              {visibleLegends.length + (thVisible ? 1 : 0)})
            </button>
            {!legendCollapsed && (
              <>
                <div className="small muted">
                  <span className="chip chip-research">{r.chip}</span> {r.nodataNote}
                </div>
                {thVisible && (
                  <div className="legend small" data-testid="research-legend-threshold">
                    <span className="swatch" style={{ background: THRESHOLD_COLOR }} />{" "}
                    {r.threshold.label(f.num(threshold, 2))}
                  </div>
                )}
                {[...visibleLegends].reverse().map((spec) => (
                  <ResearchLegend key={spec.key} spec={spec} domain={domainOf(spec)} />
                ))}
              </>
            )}
          </div>
        )}
        {cursor && (
          <div className="map-overlay coords num" aria-live="off">
            {formatCoord(cursor[0], cursor[1], coordFormat)}
          </div>
        )}
        {inspect && grid && (
          <InspectPanel
            lngLat={inspect}
            grid={grid}
            rasters={rasters}
            threshold={threshold}
            onClose={() => setInspect(null)}
          />
        )}
      </div>

      {/* ------------------------------------------------ right: metadata */}
      <aside id="ex-right" className="ex-right" aria-label={r.site}>
        <PanelResize side="right" label={t.explorer.resizePanel} />
        <section className="ex-section">
          <div className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
            <h2>{r.site}</h2>
            <span style={{ flex: 1 }} />
            <button
              className="icon-btn collapse-btn"
              aria-label={t.explorer.collapsePanel}
              aria-controls="ex-right"
              aria-expanded="true"
              title={t.explorer.collapsePanel}
              onClick={() => setPanels({ rightCollapsed: true })}
            >
              <PanelRightClose size={16} />
            </button>
          </div>
          <div className="row small">
            <span className="chip chip-research">{r.chip}</span>
            {meta.data && (
              <span className="muted mono" data-testid="research-review-status">
                {meta.data.manifest.review_status}
              </span>
            )}
          </div>
          <p className="small">{r.roiNote}</p>
        </section>

        <section className="ex-section" data-testid="research-quality">
          <h3>{r.quality.title}</h3>
          <p>
            <span className="status status-insufficient_data status-lg" data-testid="research-quality-badge">
              <HelpCircle size={15} aria-hidden />
              {r.quality.unassessed}
            </span>
          </p>
          {mqSummary && <p className="small">{r.quality.text(f.int(mqSummary.total))}</p>}
          {mqSummary && mqSummary.unknown > 0 && (
            <p className="small fresh-old">{r.quality.unknownCodes(f.int(mqSummary.unknown))}</p>
          )}
          {meta.data && (
            <dl className="dl">
              <dt>{r.quality.validFraction}</dt>
              <dd>{r.quality.notAssessed}</dd>
              <dt>{r.quality.reasonCodes}</dt>
              <dd className="reason-codes">
                {meta.data.manifest.items
                  .find((i) => i.id === "m11-measurement_quality_mask")
                  ?.quality.reason_codes.map((c) => (
                    <span key={c} className="chip">
                      {c}
                    </span>
                  ))}
              </dd>
            </dl>
          )}
        </section>

        <section className="ex-section" data-testid="research-threshold">
          <h3>{r.threshold.title}</h3>
          <label className="field">
            <span className="num">{r.threshold.label(f.num(threshold, 2))}</span>
            <input
              type="range"
              min={THRESHOLD_RANGE.min}
              max={THRESHOLD_RANGE.max}
              step={THRESHOLD_RANGE.step}
              value={threshold}
              aria-label={r.threshold.title}
              onChange={(e) => {
                const v = Math.round(Number(e.target.value) * 100) / 100;
                setThreshold(v);
                update({ th: String(v) });
              }}
            />
          </label>
          {stats && (
            <p className="small num" data-testid="research-threshold-count">
              {r.threshold.count(
                f.int(stats.th.qualified),
                f.int(stats.th.denominator),
                `${f.num(stats.th.fraction * 100, 1)} %`,
              )}
            </p>
          )}
          {stats &&
            meta.data &&
            (() => {
              const qc = meta.data.qc.threshold_sensitivity.find((q) => Math.abs(q.threshold - threshold) < 1e-9);
              if (!qc) return null;
              const ok = qc.qualified_cells === stats.th.qualified;
              return (
                <p className={`small ${ok ? "muted" : "fresh-old"}`} data-testid="research-threshold-qc">
                  {ok
                    ? r.threshold.qcMatch(f.int(qc.qualified_cells))
                    : r.threshold.qcMismatch(f.int(qc.qualified_cells))}
                </p>
              );
            })()}
          <label className="row small">
            <input
              type="checkbox"
              checked={thVisible}
              onChange={(e) => setLayer(THRESHOLD_KEY, { visible: e.target.checked })}
            />
            {r.threshold.show}
          </label>
          <p className="small muted">{r.threshold.note}</p>
          {meta.data && (
            <details>
              <summary>{r.threshold.qcTable}</summary>
              <table className="table small">
                <thead>
                  <tr>
                    <th>{r.threshold.colThreshold}</th>
                    <th className="num">{r.threshold.colCells}</th>
                    <th className="num">{r.threshold.colFraction}</th>
                  </tr>
                </thead>
                <tbody>
                  {meta.data.qc.threshold_sensitivity.map((q) => (
                    <tr key={q.threshold}>
                      <td className="num">≥ {f.num(q.threshold, 1)}</td>
                      <td className="num">{f.int(q.qualified_cells)}</td>
                      <td className="num">{f.num(q.fraction_of_roi * 100, 1)} %</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
        </section>

        <section className="ex-section" data-testid="research-compare">
          <h3>{r.compare.title}</h3>
          <div className="coh-compare">
            <div>
              <strong>{r.title.coherence}</strong>
              <div className="small muted">
                {r.compare.medianRoi}: <span className="num">{f.num(stats?.cohMedian, 3)}</span>
              </div>
              <p className="small">{r.compare.primaryText}</p>
            </div>
            <div>
              <strong>
                {r.title.phase_consistency} <span className="chip chip-warn">{r.notCoherence}</span>
              </strong>
              <div className="small muted">
                {r.compare.medianRoi}: <span className="num">{f.num(stats?.phsigMedian ?? null, 3)}</span>
              </div>
              <p className="small">{r.compare.filteredText}</p>
            </div>
          </div>
        </section>

        {meta.data && <SupportBlock meta={meta.data} />}
        {meta.data && <AcquisitionsBlock meta={meta.data} />}
        {meta.data && grid && <ProvenanceBlockResearch meta={meta.data} grid={grid} />}

        <section className="ex-section" data-testid="research-not-shown">
          <h3>{r.notShownTitle}</h3>
          <ul className="bullets small">
            {r.notShown.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>

        {meta.data && (
          <section className="ex-section" data-testid="research-limitations">
            <h3>{r.limitationsTitle}</h3>
            <LimitationList t={t} items={meta.data.manifest.limitations} />
            <details>
              <summary>{r.masksLimitationsTitle}</summary>
              <LimitationList t={t} items={meta.data.qc.masks_limitations} />
            </details>
          </section>
        )}
      </aside>

      {/* ------------------------------------------------ dates */}
      <section className="ex-time" aria-label={r.timeline}>
        <div className="timeline">
          <div className="timeline-head">
            <h3>{r.timeline}</h3>
          </div>
          {meta.data && <DateStrip meta={meta.data} />}
        </div>
      </section>
    </div>
  );
}

/* ====================================================================== parts */

function ResearchLayerRow({
  spec,
  st,
  loaded,
  info,
  onInfo,
  onChange,
  meta,
}: {
  spec: ResearchLayerSpec;
  st: UiLayer | undefined;
  loaded: boolean;
  info: boolean;
  onInfo: () => void;
  onChange: (p: Partial<UiLayer>) => void;
  meta: ResearchMeta;
}) {
  const t = useT();
  const r = t.researchMode;
  const f = useFormat();
  const title = r.title[spec.key as keyof typeof r.title];
  const item = spec.manifestId ? meta.manifest.items.find((i) => i.id === spec.manifestId) : null;
  const served = meta.delivery.files.find((x) => x.path === spec.file);
  return (
    <div className="layer-item" data-testid={`research-layer-${spec.key}`}>
      <div className="row">
        <label>
          <input type="checkbox" checked={!!st?.visible} onChange={(e) => onChange({ visible: e.target.checked })} />
          {title}
        </label>
        {spec.diagnostic && <span className="chip">{r.diagnostic}</span>}
        <button
          className="icon-btn"
          style={{ width: 24, height: 24 }}
          aria-label={`${t.layer.info}: ${title}`}
          aria-expanded={info}
          onClick={onInfo}
        >
          <Info size={13} />
        </button>
      </div>
      {st?.visible && spec.render.type !== "vector" && (
        <label className="field">
          <span>
            {t.layer.opacity} {Math.round(st.opacity * 100)} %{!loaded && ` · ${r.inspect.loading}`}
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(st.opacity * 100)}
            onChange={(e) => onChange({ opacity: Number(e.target.value) / 100 })}
          />
        </label>
      )}
      {info && (
        <dl className="dl small layer-meta" data-testid={`research-meta-${spec.key}`}>
          <dt>{r.manifestUnits}</dt>
          <dd data-testid="units">{item?.units ?? spec.manifestUnits}</dd>
          <dt>{t.common.unit}</dt>
          <dd>{r.shortUnit[spec.shortUnit]}</dd>
          <dt>{r.sensing}</dt>
          <dd className="num">
            {item?.sensing_interval
              ? `${f.dateTime(item.sensing_interval[0])} → ${f.dateTime(item.sensing_interval[1])} UTC`
              : item?.provenance.sensing_at
                ? `${f.dateTime(item.provenance.sensing_at)} UTC`
                : "2025-08-18 → 2025-08-30 UTC"}
          </dd>
          <dt>{r.quality.title}</dt>
          <dd data-testid="layer-measurement-quality">{r.quality.unassessed}</dd>
          <dt>{r.supportFraction}</dt>
          <dd>
            {item?.quality.valid_fraction === null || !item
              ? r.quality.notAssessed
              : `${f.num(item.quality.valid_fraction * 100, 1)} % · ${item.quality_fraction_scope}`}
          </dd>
          <dt>{r.source}</dt>
          <dd className="small">
            {item ? item.provenance.processing_version : r.pilotExport}
            {served && (
              <>
                <br />
                <a href={RESEARCH_BASE + spec.file} download>
                  {spec.file}
                </a>{" "}
                <span className="mono muted">sha256 {served.sha256.slice(0, 12)}…</span>
              </>
            )}
          </dd>
        </dl>
      )}
    </div>
  );
}

function ResearchLegend({ spec, domain }: { spec: ResearchLayerSpec; domain: [number, number] | null }) {
  const t = useT();
  const r = t.researchMode;
  const f = useFormat();
  const title = r.title[spec.key as keyof typeof r.title];
  const R = spec.render;
  const ramp = domain ? rampCss(spec, domain) : null;
  const lo = domain ? Math.min(...domain) : 0;
  const hi = domain ? Math.max(...domain) : 1;
  return (
    <div className="legend stack" style={{ gap: 4 }} data-testid={`research-legend-${spec.key}`}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <strong>{title}</strong>
        <span className="muted" data-testid="legend-unit">
          {r.shortUnit[spec.shortUnit]}
        </span>
      </div>
      {ramp && (
        <>
          <div className="ramp" style={{ background: ramp }} role="img" aria-label={`${lo} … ${hi}`} />
          <div className="ticks num">
            <span>{R.type === "cyclic" ? fmtPi(lo) : f.num(lo, spec.key === "amplitude" ? 1 : 2)}</span>
            {R.type === "cyclic" && <span>0</span>}
            <span>{R.type === "cyclic" ? fmtPi(hi) : f.num(hi, spec.key === "amplitude" ? 1 : 2)}</span>
          </div>
          <div className="small muted">
            {R.type === "cyclic"
              ? r.cyclicNote
              : spec.key === "amplitude"
                ? r.logStretch(f.num(lo, 1), f.num(hi, 1))
                : r.stretch(f.num(lo, 2), f.num(hi, 2))}
          </div>
        </>
      )}
      {R.type === "rgb" && <div className="small muted">{r.rgbStretch} · B04 · B03 · B02</div>}
      {R.type === "categorical" &&
        SCL_CLASSES.map((c) => (
          <div key={c.value} className="small">
            <span className="swatch" style={{ background: c.color }} /> {r.scl[c.key]}
          </div>
        ))}
      {R.type === "mask-hatch" && (
        <div className="small">
          <span className="swatch hatch" /> {r.maskHatch}
          {spec.key === "measurement_quality" && <> · 255 = {r.quality.unassessed}</>}
        </div>
      )}
      {R.type === "mask-fill" && <div className="small muted">{r.candNote}</div>}
      {spec.key === "roi" && <div className="small muted">┅ {r.roiLegend}</div>}
      {spec.key === "registration_points" && (
        <div className="small stack" style={{ gap: 2 }}>
          <span>● {r.registration.ncc_qualified}</span>
          <span>○ {r.registration.inconclusive}</span>
          <span className="muted">{r.regNote}</span>
        </div>
      )}
      {spec.diagnostic && (
        <span className="chip" style={{ justifySelf: "start" }}>
          {r.diagnostic}
          {spec.quantity === "filtered_phase_consistency" && ` · ${r.notCoherence}`}
        </span>
      )}
    </div>
  );
}

function InspectPanel({
  lngLat,
  grid,
  rasters,
  threshold,
  onClose,
}: {
  lngLat: [number, number];
  grid: Grid;
  rasters: Record<string, Raster>;
  threshold: number;
  onClose: () => void;
}) {
  const t = useT();
  const r = t.researchMode;
  const f = useFormat();
  const coordFormat = usePrefs((s) => s.coordFormat);
  const cell = cellAt(grid, lngLat[0], lngLat[1]);
  const get = (file: string, band = 0) => {
    const ras = rasters[file];
    return ras && cell ? sample(ras, cell.row, cell.col, band) : undefined;
  };
  const yn = (v: number | null | undefined) => (v === undefined ? "…" : v === 1 ? r.inspect.yes : r.inspect.no);
  const rows: { k: string; label: string; value: string; testid?: string }[] = [];
  if (cell) {
    for (const spec of RESEARCH_LAYERS) {
      const title = r.title[spec.key as keyof typeof r.title];
      if (spec.render.type === "rgb") {
        const v = [0, 1, 2].map((b) => get(spec.file, b));
        rows.push({
          k: spec.key,
          label: `${title} (B04, B03, B02)`,
          value: v.some((x) => x === undefined)
            ? "…"
            : v.some((x) => x === null)
              ? r.inspect.missing
              : v.map((x) => f.num(x!, spec.decimals)).join(" · "),
        });
      } else if (spec.render.type === "continuous" || spec.render.type === "cyclic") {
        const v = get(spec.file);
        rows.push({
          k: spec.key,
          label: title,
          testid: `inspect-${spec.key}`,
          value:
            v === undefined
              ? "…"
              : v === null
                ? r.inspect.missing
                : `${f.num(v, spec.decimals)}${spec.shortUnit === "rad" ? ` ${r.shortUnit.rad}` : ""}`,
        });
      } else if (spec.render.type === "categorical") {
        const v = get(spec.file);
        const cls = SCL_CLASSES.find((c) => c.value === v);
        rows.push({
          k: spec.key,
          label: title,
          value: v === undefined ? "…" : cls ? r.scl[cls.key] : r.inspect.missing,
        });
      }
    }
    const mq = get("measurement_quality_mask.tif");
    const reg = get("registration_assessment_points.tif");
    const coh = get("coherence.tif");
    rows.push(
      { k: "roi", label: r.inspect.inRoi, value: yn(get("analysis_roi_mask.tif")) },
      { k: "valid", label: r.support.valid, value: yn(get("valid_mask.tif")) },
      { k: "clear", label: r.support.opticalClear, value: yn(get("optical_clear_mask.tif")) },
      {
        k: "th",
        label: r.inspect.thresholdState(f.num(threshold, 2)),
        value:
          coh === undefined
            ? "…"
            : coh === null
              ? r.inspect.missing
              : coh >= Math.fround(threshold)
                ? r.inspect.yes
                : r.inspect.no,
      },
      {
        k: "mq",
        label: r.quality.title,
        testid: "inspect-measurement-quality",
        value:
          mq === undefined
            ? "…"
            : classifyMeasurementQuality(mq) === "unassessed"
              ? `${r.quality.unassessed} (255)`
              : `${r.registration.unknown_code} (${mq})`,
      },
      { k: "cand", label: r.title.reference_candidates, value: yn(get("reference_candidate_mask.tif")) },
      {
        k: "reg",
        label: r.title.registration_points,
        value: reg === undefined ? "…" : r.registration[classifyRegistration(reg)],
      },
    );
  }
  const center = cell ? cellCenter(grid, cell.row, cell.col) : null;
  const size = cellSizeMetres(grid);
  return (
    <div
      className="map-overlay inspect research-inspect"
      role="dialog"
      aria-label={r.inspect.title}
      data-testid="research-inspect"
    >
      <div className="row" style={{ justifyContent: "space-between" }}>
        <strong>{r.inspect.title}</strong>
        <button className="icon-btn" style={{ width: 24, height: 24 }} aria-label={t.common.close} onClick={onClose}>
          <X size={14} />
        </button>
      </div>
      <span className="num small">{formatCoord(lngLat[0], lngLat[1], coordFormat)}</span>
      {!cell && <span className="small muted">{r.inspect.outside}</span>}
      {cell && center && (
        <span className="small muted num">
          {r.inspect.cell(cell.row, cell.col)} · ≈ {Math.round(size.x)} × {Math.round(size.y)} m
        </span>
      )}
      {cell && (
        <dl className="dl">
          {rows.map((row) => (
            <div key={row.k} style={{ display: "contents" }}>
              <dt>{row.label}</dt>
              <dd className="num" data-testid={row.testid}>
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <span className="chip chip-research" style={{ justifySelf: "start" }}>
        {r.chip}
      </span>
      <button
        className="btn btn-sm btn-ghost"
        onClick={() => navigator.clipboard?.writeText(`${lngLat[1].toFixed(6)}, ${lngLat[0].toFixed(6)}`)}
      >
        {t.explorer.copyCoords}
      </button>
    </div>
  );
}

function SupportBlock({ meta }: { meta: ResearchMeta }) {
  const t = useT();
  const r = t.researchMode;
  const f = useFormat();
  const q = meta.qc;
  const row = (label: string, n: number) => (
    <>
      <dt>{label}</dt>
      <dd className="num">
        {f.int(n)} <span className="muted">({f.num((n / q.roi_cells) * 100, 1)} %)</span>
      </dd>
    </>
  );
  return (
    <section className="ex-section" data-testid="research-support">
      <h3>{r.support.title}</h3>
      <dl className="dl">
        <dt>{r.support.roi}</dt>
        <dd className="num">{f.int(q.roi_cells)}</dd>
        {row(r.support.geometric, q.geometry_covered_roi_cells)}
        {row(r.support.finite, q.finite_roi_cells)}
        {row(r.support.valid, q.guarded_valid_roi_cells)}
        {row(r.support.opticalClear, q.optical_clear_roi_cells)}
      </dl>
      <p className="small muted">{r.support.note}</p>
    </section>
  );
}

function AcquisitionsBlock({ meta }: { meta: ResearchMeta }) {
  const t = useT();
  const r = t.researchMode;
  const f = useFormat();
  const [ref, sec] = [...meta.manifest.acquisitions].sort((a, b) => a.sensing_start.localeCompare(b.sensing_start));
  const bperp = meta.coreg.baseline_catalog["IW-3 Bperp at midrange for first common burst"];
  const days =
    ref && sec ? daysBetween(new Date(ref.sensing_start.slice(0, 10)), new Date(sec.sensing_start.slice(0, 10))) : null;
  const opt = meta.optical.cdse_product;
  const optItem = meta.manifest.items.find((i) => i.id === "m11-true_color_reflectance");
  return (
    <section className="ex-section" data-testid="research-acquisitions">
      <h3>{r.acquisitions.title}</h3>
      <dl className="dl">
        {[
          [r.acquisitions.reference, ref],
          [r.acquisitions.secondary, sec],
        ].map(([label, a]) =>
          a && typeof a !== "string" ? (
            <div key={a.id} style={{ display: "contents" }}>
              <dt>{label as string}</dt>
              <dd>
                <span className="num">{f.dateTime(a.sensing_start)} UTC</span>
                <div className="small muted">
                  Sentinel-1{a.platform} · {a.operational_mode} · {a.polarisation} ·{" "}
                  {r.acquisitions.orbit(a.relative_orbit, a.orbit_direction ?? "")}
                </div>
                <div className="small mono muted break">{a.name}</div>
              </dd>
            </div>
          ) : null,
        )}
        <dt>{r.acquisitions.optical}</dt>
        <dd>
          <span className="num">{f.dateTime(optItem?.provenance.sensing_at)} UTC</span>
          <div className="small muted">
            Sentinel-2{opt.platform} L2A · {meta.optical.stac_item.collection}
          </div>
          <div className="small mono muted break">{opt.name}</div>
        </dd>
      </dl>
      <p className="small">
        {days !== null && r.acquisitions.temporalBaseline(days)}
        {bperp && <> · {r.acquisitions.perpBaseline(f.num(Number(bperp), 1))}</>}
      </p>
      <p className="small muted">{r.acquisitions.opticalNote}</p>
    </section>
  );
}

function ProvenanceBlockResearch({ meta, grid }: { meta: ResearchMeta; grid: Grid }) {
  const t = useT();
  const r = t.researchMode;
  const f = useFormat();
  const p = meta.manifest.items[0]!.provenance;
  const size = cellSizeMetres(grid);
  return (
    <section className="ex-section" data-testid="research-provenance">
      <h3>{r.processing.title}</h3>
      <dl className="dl">
        <dt>{r.processing.software}</dt>
        <dd>{p.processing_version}</dd>
        <dt>{r.processing.swathPol}</dt>
        <dd>
          IW{meta.tops.swaths?.replace(/[[\]]/g, "")} · {meta.tops.polarization?.toUpperCase()}
        </dd>
        <dt>{r.processing.looks}</dt>
        <dd>
          {meta.tops.azimuthLooks && meta.tops.rangeLooks
            ? r.processing.looksValue(meta.tops.azimuthLooks, meta.tops.rangeLooks)
            : "—"}
        </dd>
        <dt>{r.processing.filter}</dt>
        <dd>{r.processing.filterValue}</dd>
        <dt>{r.processing.unwrap}</dt>
        <dd>{meta.tops.unwrap === false ? r.processing.notRun : "—"}</dd>
        <dt>{r.processing.grid}</dt>
        <dd>{r.processing.gridValue(grid.width, grid.height, f.num(size.x, 0), f.num(size.y, 0))}</dd>
        <dt>{r.processing.snapshot}</dt>
        <dd className="mono small">{meta.manifest.snapshot_id}</dd>
        <dt>{r.processing.run}</dt>
        <dd className="mono small">{p.processing_run_id}</dd>
        <dt>{r.processing.analysisAt}</dt>
        <dd className="num">{f.dateTime(p.analysis_at)} UTC</dd>
        <dt>{r.processing.delivery}</dt>
        <dd>{r.processing.deliveryValue}</dd>
      </dl>
      <details>
        <summary>{r.processing.files}</summary>
        <ul className="plain small mono file-list">
          {meta.delivery.files.map((x) => (
            <li key={x.path}>
              <a href={RESEARCH_BASE + x.path} download>
                {x.path}
              </a>{" "}
              <span className="muted">
                {f.int(x.bytes)} B · {x.sha256.slice(0, 16)}…
              </span>
            </li>
          ))}
        </ul>
      </details>
      <details>
        <summary>{r.processing.code}</summary>
        <ul className="plain small mono file-list">
          {Object.entries(meta.manifest.provenance_receipt.code).map(([k, v]) => (
            <li key={k}>
              {k} <span className="muted">{v.slice(0, 16)}…</span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

function LimitationList({ t, items }: { t: Dict; items: string[] }) {
  return (
    <ul className="bullets small">
      {items.map((s) => {
        const code = limitationCode(s);
        return (
          <li key={s} lang={code ? undefined : "en"}>
            {code ? t.researchMode.limit[code] : s}
          </li>
        );
      })}
    </ul>
  );
}

function DateStrip({ meta }: { meta: ResearchMeta }) {
  const t = useT();
  const r = t.researchMode;
  const [ref, sec] = [...meta.manifest.acquisitions].sort((a, b) => a.sensing_start.localeCompare(b.sensing_start));
  const opt = meta.manifest.items.find((i) => i.id === "m11-true_color_reflectance")?.provenance.sensing_at;
  if (!ref || !sec) return null;
  const start = Date.parse(ref.sensing_start) - 2 * 86400e3;
  const end = Date.parse(sec.sensing_start) + 2 * 86400e3;
  const pos = (iso: string) => `${((Date.parse(iso) - start) / (end - start)) * 100}%`;
  const marks = [
    { iso: ref.sensing_start, label: `S1 · ${r.acquisitions.reference}`, cls: "s1" },
    ...(opt ? [{ iso: opt, label: `S2 · ${r.acquisitions.optical}`, cls: "s2 above" }] : []),
    { iso: sec.sensing_start, label: `S1 · ${r.acquisitions.secondary}`, cls: "s1" },
  ];
  return (
    <div className="date-strip" data-testid="research-dates">
      <div className="date-axis" />
      <div
        className="date-pair"
        style={{ left: pos(ref.sensing_start), right: `calc(100% - ${pos(sec.sensing_start)})` }}
      />
      {marks.map((m) => (
        <div key={m.iso} className={`date-mark ${m.cls}`} style={{ left: pos(m.iso) }}>
          <span className="date-dot" aria-hidden="true" />
          <span className="small num">{m.iso.slice(0, 10)}</span>
          <span className="small muted">{m.label}</span>
        </div>
      ))}
    </div>
  );
}
