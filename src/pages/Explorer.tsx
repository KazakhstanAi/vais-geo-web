import type { Map as MLMap } from "maplibre-gl";
import {
  ChevronDown,
  ChevronUp,
  Columns2,
  Download,
  Info,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  X,
} from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { getApi } from "../api/client";
import type { InspectResult } from "../api/adapter";
import type { LayerDescriptor, LayerKind, SiteSummary } from "../api/contracts";
import { useAnomalies, useLayers, useObservations, useQuality, useSite, useSites, useTimeSeries } from "../api/queries";
import { TimeSeriesChart } from "../charts/TimeSeriesChart";
import {
  ErrorState,
  Freshness,
  Limitations,
  Loading,
  ProvenanceBlock,
  QualityMeter,
  StatusBadge,
  SyntheticChip,
} from "../components/data";
import { useFormat } from "../components/format";
import { PanelResize } from "../components/PanelResize";
import { Timeline } from "../components/Timeline";
import { useLocalized, useT } from "../i18n";
import { daysBetween, parseISO } from "../lib/dates";
import { formatCoord } from "../lib/geo";
import { effectiveStatus, STATUS_PRIORITY } from "../lib/status";
import { Legend } from "../map/Legend";
import { exportMapPng, MapView, RASTER_ORDER, type LayerUiState } from "../map/MapView";
import { usePrefs } from "../state/prefs";
import { ModeSwitch } from "./ModeSwitch";

// Research mode is a separate chunk (geotiff decoder); demo mode never loads it.
const ResearchExplorer = lazy(() => import("./ResearchExplorer"));

const DEFAULT_LAYERS = "insar.los_velocity@85,aoi.boundary,anomaly.flags";
const GROUP_ORDER: LayerDescriptor["group"][] = ["sentinel1", "sentinel2", "analysis", "vectors"];

function parseLayers(s: string): Partial<Record<LayerKind, LayerUiState>> {
  const out: Partial<Record<LayerKind, LayerUiState>> = {};
  for (const part of s.split(",").filter(Boolean)) {
    const [k, o] = part.split("@");
    out[k as LayerKind] = { visible: true, opacity: o ? Math.max(0, Math.min(100, Number(o))) / 100 : 1 };
  }
  return out;
}

function serializeLayers(st: Partial<Record<LayerKind, LayerUiState>>): string {
  return Object.entries(st)
    .filter(([, v]) => v?.visible)
    .map(([k, v]) => (v!.opacity < 1 ? `${k}@${Math.round(v!.opacity * 100)}` : k))
    .join(",");
}

export function siteCenter(s: SiteSummary | undefined | null): [number, number] | null {
  const g = s?.location?.geometry;
  return g?.type === "Point" ? (g.coordinates as [number, number]) : null;
}

export default function Explorer() {
  const [params] = useSearchParams();
  if (params.get("mode") === "research")
    return (
      <Suspense fallback={<Loading />}>
        <ResearchExplorer />
      </Suspense>
    );
  return <DemoExplorer />;
}

function DemoExplorer() {
  const t = useT();
  const f = useFormat();
  const name = useLocalized();
  const coordFormat = usePrefs((s) => s.coordFormat);
  const basemap = usePrefs((s) => s.basemap);
  const setBasemap = usePrefs((s) => s.setBasemap);
  const panels = usePrefs((s) => s.panels);
  const setPanels = usePrefs((s) => s.setPanels);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const siteId = params.get("site");
  const date = params.get("t");
  const cmp = params.get("cmp") as LayerKind | null;
  const layersParam = params.get("layers") ?? DEFAULT_LAYERS;
  // Local mirror so toggles respond immediately; the URL (shareable state) follows in a transition.
  const [layerState, setLayerState] = useState(() => parseLayers(layersParam));
  useEffect(() => setLayerState(parseLayers(layersParam)), [layersParam]);
  const pt = params.get("pt")?.split(",").map(Number) as [number, number] | undefined;
  const point: [number, number] | null = pt && pt.length === 2 && pt.every(Number.isFinite) ? pt : null;

  const update = (patch: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const n = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) v === null || v === "" ? n.delete(k) : n.set(k, v);
        return n;
      },
      { replace: true },
    );

  const sites = useSites();
  const site = useSite(siteId);
  const layers = useLayers(siteId, date);
  const obs = useObservations(siteId ?? undefined);
  const quality = useQuality(siteId);
  const flags = useAnomalies(siteId);
  const series = useTimeSeries(siteId && site.data?.is_synthetic ? siteId : null, "los_displacement", point);

  const [filter, setFilter] = useState("");
  const [cursor, setCursor] = useState<[number, number] | null>(null);
  const [inspect, setInspect] = useState<{ lngLat: [number, number]; result: InspectResult | null } | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [split, setSplit] = useState(50);
  const [info, setInfo] = useState<LayerKind | null>(null);
  // collapsed by default on narrow screens so the legend does not cover the map
  const [legendCollapsed, setLegendCollapsed] = useState(
    () => typeof matchMedia !== "undefined" && matchMedia("(max-width: 900px)").matches,
  );
  const mapA = useRef<MLMap | null>(null);
  const mapB = useRef<MLMap | null>(null);
  const mapWrap = useRef<HTMLDivElement>(null);

  // camera sync for compare mode
  useEffect(() => {
    if (!cmp) return;
    const a = mapA.current;
    const b = mapB.current;
    if (!a || !b) return;
    let lock = false;
    const link = (from: MLMap, to: MLMap) => () => {
      if (lock) return;
      lock = true;
      to.jumpTo({ center: from.getCenter(), zoom: from.getZoom() });
      lock = false;
    };
    const ab = link(a, b);
    const ba = link(b, a);
    a.on("move", ab);
    b.on("move", ba);
    ab();
    return () => {
      a.off("move", ab);
      b.off("move", ba);
    };
  });

  useEffect(() => setInspect(null), [siteId]);

  const allSites = useMemo(() => {
    const items = sites.data?.items ?? [];
    return [...items]
      .map((s) => ({
        ...s,
        status: effectiveStatus(s.status, s.freshness.last_acquisition_at, s.freshness.outdated_after_days),
      }))
      .sort(
        (a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status] || name(a.name).localeCompare(name(b.name)),
      );
  }, [sites.data, name]);
  const visibleSites = allSites.filter((s) => name(s.name).toLowerCase().includes(filter.toLowerCase()));
  const selected = allSites.find((s) => s.id === siteId) ?? null;
  const center = siteCenter(selected);
  const focus = center
    ? { key: siteId!, center, zoom: selected?.is_synthetic ? 12.6 : 11 }
    : { key: "kz", center: [65.5, 50] as [number, number], zoom: 4.6 };

  const descs = layers.data ?? [];
  const visibleDescs = descs.filter((d) => layerState[d.kind]?.visible);
  const legends = [...visibleDescs].sort((a, b) => RASTER_ORDER.indexOf(b.kind) - RASTER_ORDER.indexOf(a.kind));
  const selectedS1 = descs.find((d) => d.kind === "insar.los_displacement")?.time.end ?? null;
  const selectedS2 = descs.find((d) => d.kind === "s2.truecolor")?.time.start ?? null;
  const selectedDate = date ?? selectedS1;

  const setLayer = (kind: LayerKind, patch: Partial<LayerUiState>) => {
    const cur = layerState[kind] ?? { visible: false, opacity: 1 };
    const next = { ...layerState, [kind]: { ...cur, ...patch } };
    setLayerState(next);
    update({ layers: serializeLayers(next) });
  };

  const onMapClick = async (lngLat: [number, number]) => {
    if (!siteId || !site.data?.is_synthetic) return;
    setInspect({ lngLat, result: null });
    const result = await getApi()
      .inspect(siteId, lngLat)
      .catch(() => null);
    setInspect({ lngLat, result });
  };

  const onExport = () => {
    if (!mapA.current) return;
    const lines = [
      `VAIS GeoAI · ${selected ? name(selected.name) : ""} · ${visibleDescs.map((d) => t.layer.title[d.kind]).join(", ")}`,
      `${t.explorer.selectedDate}: ${selectedDate ?? "—"} UTC · ${visibleDescs[0]?.provenance.processing_run_id ?? ""} · ${t.limitation.not_safety_assessment}`,
      ...(visibleDescs.some((d) => d.is_synthetic) ? ["DEMO — synthetic data, not measurements"] : []),
    ];
    exportMapPng(
      mapA.current,
      lines,
      `${visibleDescs.some((d) => d.is_synthetic) ? "DEMO_" : ""}vais-geo_${siteId ?? "map"}_${selectedDate ?? ""}.png`,
    );
  };

  const dragSplit = (e: React.PointerEvent) => {
    const wrap = mapWrap.current;
    if (!wrap) return;
    const move = (ev: PointerEvent) => {
      const r = wrap.getBoundingClientRect();
      setSplit(Math.max(5, Math.min(95, ((ev.clientX - r.left) / r.width) * 100)));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    e.preventDefault();
  };

  const cmpDesc = cmp ? descs.find((d) => d.kind === cmp) : undefined;
  const nearestDiff = date && selectedS1 ? daysBetween(parseISO(date), parseISO(selectedS1)) : 0;
  const openFlags = (flags.data?.items ?? []).filter(
    (x) => x.review_state === "open" || x.review_state === "in_review",
  );

  return (
    <div
      className={`explorer${selected ? "" : " no-right"}${panels.leftCollapsed ? " left-collapsed" : ""}${panels.rightCollapsed ? " right-collapsed" : ""}`}
      style={{ "--left-w": `${panels.leftW}px`, "--right-w": `${panels.rightW}px` } as React.CSSProperties}
    >
      {/* ------------------------------------------------ left panel */}
      <aside id="ex-left" className="ex-left" aria-label={t.explorer.panelLeft}>
        <div className="ex-head">
          <h3>{t.explorer.panelLeft}</h3>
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
          <ModeSwitch mode="demo" />
        </section>
        <section className="ex-section">
          <h3>{t.explorer.objects}</h3>
          <input
            className="input"
            placeholder={t.explorer.filterPlaceholder}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label={t.explorer.filterPlaceholder}
          />
          {sites.isLoading && <Loading />}
          {sites.error && <ErrorState error={sites.error} onRetry={() => sites.refetch()} />}
          <ul className="plain stack" style={{ gap: 2 }}>
            {visibleSites.map((s) => (
              <li key={s.id}>
                <button
                  className="site-item"
                  aria-pressed={s.id === siteId}
                  onClick={() => update({ site: s.id, t: null, pt: null })}
                >
                  <span>{name(s.name)}</span>
                  <SyntheticChip synthetic={s.is_synthetic} />
                  <StatusBadge status={s.status} />
                  <span className="small muted num">{s.freshness.last_acquisition_at?.slice(0, 10) ?? "—"}</span>
                </button>
              </li>
            ))}
            {!visibleSites.length && !sites.isLoading && <li className="small muted">{t.explorer.noObjects}</li>}
          </ul>
        </section>
        <section className="ex-section">
          <h3>{t.explorer.layers}</h3>
          {!siteId && <p className="small muted">{t.explorer.selectSite}</p>}
          {siteId && layers.isLoading && <Loading />}
          {siteId && layers.error && <ErrorState error={layers.error} onRetry={() => layers.refetch()} />}
          {siteId && !layers.isLoading && descs.length <= 1 && <p className="small muted">{t.explorer.noLayers}</p>}
          {GROUP_ORDER.map((g) => {
            const inGroup = descs.filter((d) => d.group === g);
            if (!inGroup.length) return null;
            return (
              <div key={g}>
                <div className="layer-group-title">{t.layer.group[g]}</div>
                {inGroup.map((d) => {
                  const st = layerState[d.kind];
                  return (
                    <div key={d.kind} className="layer-item">
                      <div className="row">
                        <label>
                          <input
                            type="checkbox"
                            checked={!!st?.visible}
                            onChange={(e) => setLayer(d.kind, { visible: e.target.checked })}
                          />
                          {t.layer.title[d.kind]}
                        </label>
                        <button
                          className="icon-btn"
                          style={{ width: 24, height: 24 }}
                          aria-label={`${t.layer.info}: ${t.layer.title[d.kind]}`}
                          aria-expanded={info === d.kind}
                          onClick={() => setInfo(info === d.kind ? null : d.kind)}
                        >
                          <Info size={13} />
                        </button>
                      </div>
                      {st?.visible && d.render.type !== "geojson" && (
                        <label className="field">
                          <span>
                            {t.layer.opacity} {Math.round(st.opacity * 100)} %
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={Math.round(st.opacity * 100)}
                            onChange={(e) => setLayer(d.kind, { opacity: Number(e.target.value) / 100 })}
                          />
                        </label>
                      )}
                      {info === d.kind && (
                        <div className="small stack" style={{ gap: 4, padding: "4px 0 4px 24px" }}>
                          <span className="muted num">
                            {d.time.start} {d.time.end && d.time.end !== d.time.start ? `→ ${d.time.end}` : ""} UTC
                          </span>
                          {d.quality.coverage_pct !== null && (
                            <span>
                              {t.common.coverage}: {d.quality.coverage_pct} %
                            </span>
                          )}
                          <ProvenanceBlock p={d.provenance} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </section>
        <section className="ex-section">
          <label className="field">
            {t.explorer.basemap}
            <select className="select" value={basemap} onChange={(e) => setBasemap(e.target.value as "osm" | "none")}>
              <option value="osm">{t.explorer.basemapOsm}</option>
              <option value="none">{t.explorer.basemapNone}</option>
            </select>
          </label>
          {selected?.is_synthetic && <p className="small muted">{t.explorer.extentNote}</p>}
        </section>
        <PanelResize side="left" label={t.explorer.resizePanel} />
      </aside>

      {/* ------------------------------------------------ map */}
      <div className="ex-map" ref={mapWrap}>
        {panels.leftCollapsed && (
          <button
            className="btn btn-sm panel-reopen map-overlay"
            style={{ left: 10 }}
            aria-controls="ex-left"
            aria-expanded="false"
            onClick={() => setPanels({ leftCollapsed: false })}
          >
            <PanelLeftOpen size={14} /> {t.explorer.panelLeft}
          </button>
        )}
        {selected && panels.rightCollapsed && (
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
          ariaLabel={t.explorer.mapLabel}
          sites={allSites}
          selectedSiteId={siteId}
          layers={descs}
          layerState={layerState}
          focus={focus}
          points={point ? [point] : inspect ? [inspect.lngLat] : []}
          onSiteClick={(id) => update({ site: id, t: null, pt: null })}
          onFlagClick={(id) => navigate(`/app/review?flag=${encodeURIComponent(id)}`)}
          onMapClick={onMapClick}
          onCursor={setCursor}
          onReady={(m) => (mapA.current = m)}
        />
        {cmp && cmpDesc && (
          <>
            <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 0 0 ${split}%)`, zIndex: 1 }}>
              <MapView
                ariaLabel={`${t.explorer.mapLabel} — ${t.explorer.right}`}
                sites={allSites}
                selectedSiteId={siteId}
                layers={descs}
                layerState={{ [cmp]: { visible: true, opacity: 1 }, "aoi.boundary": { visible: true, opacity: 1 } }}
                focus={null}
                onReady={(m) => (mapB.current = m)}
              />
            </div>
            <div className="compare-handle" style={{ left: `${split}%` }}>
              <button
                aria-label={t.explorer.compareHint}
                onPointerDown={dragSplit}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft") setSplit((s) => Math.max(5, s - 5));
                  if (e.key === "ArrowRight") setSplit((s) => Math.min(95, s + 5));
                }}
              >
                ⇆
              </button>
            </div>
            <span className="map-overlay compare-label" style={{ right: 10 }}>
              {t.explorer.right}: {t.layer.title[cmp]}
            </span>
          </>
        )}
        <div className="map-overlay map-tools" style={{ left: 10, top: 10 }}>
          <button
            className="btn btn-ghost btn-sm"
            disabled={!siteId || descs.length < 2}
            aria-pressed={!!cmp}
            onClick={() => update({ cmp: cmp ? null : (descs.find((d) => d.kind === "s2.truecolor")?.kind ?? null) })}
          >
            <Columns2 size={14} /> <span className="label-text">{t.explorer.compare}</span>
          </button>
          {cmp && (
            <select
              className="select"
              style={{ minHeight: 26, width: 180 }}
              value={cmp}
              aria-label={t.explorer.compareWith}
              onChange={(e) => update({ cmp: e.target.value })}
            >
              {descs
                .filter((d) => d.render.type !== "geojson")
                .map((d) => (
                  <option key={d.kind} value={d.kind}>
                    {t.layer.title[d.kind]}
                  </option>
                ))}
            </select>
          )}
          <button className="btn btn-ghost btn-sm" onClick={onExport} title={t.explorer.exportPng}>
            <Download size={14} /> PNG
          </button>
        </div>
        {legends.length > 0 && (
          <div className="map-overlay legend-stack" role="region" aria-label={t.explorer.legend}>
            <button
              className="btn btn-ghost btn-sm"
              style={{ justifySelf: "start", padding: 0 }}
              aria-expanded={!legendCollapsed}
              onClick={() => setLegendCollapsed((c) => !c)}
            >
              {legendCollapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />} {t.explorer.legend} (
              {legends.length})
            </button>
            {!legendCollapsed && legends.map((d) => <Legend key={d.kind} layer={d} />)}
          </div>
        )}
        {cursor && (
          <div className="map-overlay coords num" aria-live="off">
            {formatCoord(cursor[0], cursor[1], coordFormat)}
          </div>
        )}
        {inspect && (
          <div className="map-overlay inspect" role="dialog" aria-label={t.explorer.inspectTitle}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>{t.explorer.inspectTitle}</strong>
              <button
                className="icon-btn"
                style={{ width: 24, height: 24 }}
                aria-label={t.common.close}
                onClick={() => setInspect(null)}
              >
                <X size={14} />
              </button>
            </div>
            <span className="num small">{formatCoord(inspect.lngLat[0], inspect.lngLat[1], coordFormat)}</span>
            {!inspect.result && <span className="small muted">{t.explorer.inspectOutside}</span>}
            {inspect.result && !inspect.result.valid && (
              <span className="small">
                {t.explorer.inspectNoData(inspect.result.validObservations, inspect.result.totalObservations)}
              </span>
            )}
            {inspect.result && (
              <dl className="dl">
                {inspect.result.valid && (
                  <>
                    <dt>{t.layer.title["insar.los_velocity"]}</dt>
                    <dd className="num">
                      {f.signed(inspect.result.velocity)} ± {f.num(inspect.result.sigma)} {f.unit("mm/yr")}
                    </dd>
                    <dt>{t.layer.title["insar.velocity_change"]}</dt>
                    <dd className="num">
                      {f.signed(inspect.result.velocityChange)} {f.unit("mm/yr")}
                    </dd>
                  </>
                )}
                <dt>{t.layer.title["insar.coherence"]}</dt>
                <dd className="num">
                  {f.num(inspect.result.coherence, 2)} <span className="muted">(≥ 0.35)</span>
                </dd>
                <dt>{t.common.validObs}</dt>
                <dd className="num">
                  {t.common.obsCount(inspect.result.validObservations, inspect.result.totalObservations)}
                </dd>
                <dt>{t.common.period}</dt>
                <dd className="num small">
                  {inspect.result.period.from} → {inspect.result.period.to}
                </dd>
              </dl>
            )}
            {inspect.result && <SyntheticChip synthetic={inspect.result.is_synthetic} />}
            <div className="row">
              {inspect.result?.valid && (
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    update({ pt: `${inspect.lngLat[0].toFixed(5)},${inspect.lngLat[1].toFixed(5)}` });
                    setExpanded(true);
                  }}
                >
                  {t.explorer.openSeries}
                </button>
              )}
              <button
                className="btn btn-sm btn-ghost"
                onClick={() =>
                  navigator.clipboard?.writeText(`${inspect.lngLat[1].toFixed(6)}, ${inspect.lngLat[0].toFixed(6)}`)
                }
              >
                {t.explorer.copyCoords}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ------------------------------------------------ right panel */}
      {selected && (
        <aside id="ex-right" className="ex-right" aria-label={name(selected.name)}>
          <PanelResize side="right" label={t.explorer.resizePanel} />
          <section className="ex-section">
            <div className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
              <h2>{name(selected.name)}</h2>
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
              <button
                className="icon-btn"
                aria-label={t.common.close}
                onClick={() => update({ site: null, t: null, pt: null, cmp: null })}
              >
                <X size={16} />
              </button>
            </div>
            <div className="row small muted">
              {t.objectType[selected.type]} <SyntheticChip synthetic={selected.is_synthetic} />
            </div>
            <StatusBadge status={selected.status} large />
            <p className="small">
              {selected.status === "no_anomaly_detected" && selected.status_period && selected.valid_observations
                ? t.status.noAnomalySentence(
                    selected.valid_observations,
                    selected.status_period.from,
                    selected.status_period.to,
                  )
                : t.status.description[selected.status]}
            </p>
            {selected.status_reason && (
              <p className="small muted">{t.status.reason[selected.status_reason] ?? selected.status_reason}</p>
            )}
            <dl className="dl">
              <dt>{t.common.lastAcquisition}</dt>
              <dd>
                <Freshness
                  iso={selected.freshness.last_acquisition_at}
                  thresholdDays={selected.freshness.outdated_after_days}
                />
              </dd>
              <dt>{t.common.lastProcessed}</dt>
              <dd className="num">{f.date(selected.freshness.last_processed_at)}</dd>
              <dt>{t.site.geometry}</dt>
              <dd>
                {selected.location
                  ? selected.is_synthetic
                    ? t.geometryRole.facility_boundary
                    : t.site.geometryPointOnly
                  : t.site.geometryNone}
              </dd>
            </dl>
          </section>
          <section className="ex-section">
            <h3>{t.common.quality}</h3>
            {quality.isLoading && <Loading lines={2} />}
            {quality.data && (
              <dl className="dl">
                <dt>{t.common.validObs}</dt>
                <dd>
                  <QualityMeter
                    value={quality.data.acquisitions.valid}
                    max={Math.max(quality.data.acquisitions.available, quality.data.required_valid_observations)}
                    threshold={quality.data.required_valid_observations}
                  />
                </dd>
                <dt>{t.layer.title["insar.coherence"]}</dt>
                <dd>
                  <QualityMeter
                    value={quality.data.coherence.mean}
                    max={1}
                    threshold={quality.data.coherence.threshold}
                  />
                </dd>
                <dt>{t.common.coverage}</dt>
                <dd>
                  <QualityMeter value={quality.data.coverage_pct} max={100} />
                </dd>
              </dl>
            )}
            {quality.data?.notes.map((n) => (
              <p key={n.code} className={`small ${n.severity === "warning" ? "fresh-old" : "muted"}`}>
                {t.qualityNote[n.code] ?? n.code}
              </p>
            ))}
          </section>
          {selected.is_synthetic && (
            <section className="ex-section">
              <h3>{t.site.aggregate}</h3>
              {series.data && (
                <TimeSeriesChart
                  className="chart-sm"
                  inputs={[{ label: point ? t.explorer.pointSeries : t.explorer.facilityMedian, series: series.data }]}
                  yName={f.unit("mm")}
                />
              )}
              {series.isLoading && <Loading lines={2} />}
              {series.data?.reference?.date && (
                <span className="small muted">{t.charts.reference(series.data.reference.date)}</span>
              )}
            </section>
          )}
          {selected.is_synthetic && (
            <section className="ex-section">
              <h3>{t.site.flags}</h3>
              <p className="small">
                {t.methods.statistical_threshold}:{" "}
                {openFlags.filter((x) => x.method.id === "statistical_threshold").length} · {t.methods.isolation_forest}
                : {openFlags.filter((x) => x.method.id === "isolation_forest").length}
              </p>
              <p className="small muted">{t.review.intro}</p>
              <Link className="btn btn-sm" to={`/app/review?site=${selected.id}`}>
                {t.explorer.reviewFlags}
              </Link>
            </section>
          )}
          <section className="ex-section">
            <details>
              <summary>{t.explorer.limitations}</summary>
              {site.data && <Limitations codes={site.data.limitations} />}
            </details>
            <Link className="btn btn-sm" to={`/app/sites/${selected.id}`}>
              {t.explorer.viewDetails}
            </Link>
          </section>
        </aside>
      )}

      {/* ------------------------------------------------ timeline */}
      <section className="ex-time" aria-label={t.explorer.timeline}>
        <div className="timeline">
          <div className="timeline-head">
            <h3>{t.explorer.timeline}</h3>
            {siteId && selectedDate && (
              <span className="small num">
                {t.explorer.selectedDate}: S1{" "}
                {date ? t.explorer.nearest(selectedS1 ?? "—", nearestDiff) : (selectedS1 ?? "—")} · S2{" "}
                {selectedS2 ?? "—"}
              </span>
            )}
            {point && (
              <button className="btn btn-sm btn-ghost" onClick={() => update({ pt: null })}>
                {t.explorer.facilityMedian}
              </button>
            )}
            <span style={{ flex: 1 }} />
            {selected?.is_synthetic && (
              <button className="btn btn-sm btn-ghost" aria-expanded={expanded} onClick={() => setExpanded((e) => !e)}>
                {expanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}{" "}
                {expanded ? t.explorer.collapseTimeline : t.explorer.expandTimeline}
              </button>
            )}
          </div>
          {!siteId && <p className="small muted">{t.explorer.selectSite}</p>}
          {siteId && obs.data && !obs.data.items.length && <p className="small muted">{t.site.noMeasurements}</p>}
          {obs.data && obs.data.items.length > 0 && (
            <Timeline observations={obs.data.items} selected={selectedS1} onSelect={(d) => update({ t: d })} />
          )}
          {expanded && series.data && (
            <TimeSeriesChart
              inputs={[{ label: point ? t.explorer.pointSeries : t.explorer.facilityMedian, series: series.data }]}
              yName={t.charts.displacement}
              windows={flags.data?.items[0]?.window ?? null}
            />
          )}
        </div>
      </section>
    </div>
  );
}
