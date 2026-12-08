import { useQueries } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { getApi } from "../api/client";
import { useAnomalies, useLayers, useSite, useTimeSeries } from "../api/queries";
import { axisStyle, baseOption, EChart } from "../charts/EChart";
import { TimeSeriesChart, type SeriesInput } from "../charts/TimeSeriesChart";
import { EmptyState, Loading, Panel, ProvenanceBlock } from "../components/data";
import { useFormat } from "../components/format";
import { SitePicker, useSiteParam } from "../components/SitePicker";
import { useT } from "../i18n";
import { Legend } from "../map/Legend";
import { MapView, POINT_COLORS } from "../map/MapView";
import { siteCenter } from "./Explorer";
import { DATA_MODE } from "../api/client";

export default function Deformation() {
  const t = useT();
  const f = useFormat();
  const { siteId, setSite, items } = useSiteParam();
  const [params, setParams] = useSearchParams();
  const pts: [number, number][] = (params.get("pts") ?? "")
    .split(";")
    .filter(Boolean)
    .map((p) => p.split(",").map(Number) as [number, number])
    .filter((p) => p.length === 2 && p.every(Number.isFinite));
  const setPts = (next: [number, number][]) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (next.length) n.set("pts", next.map((x) => `${x[0].toFixed(5)},${x[1].toFixed(5)}`).join(";"));
        else n.delete("pts");
        return n;
      },
      { replace: true },
    );

  const site = useSite(siteId);
  const layers = useLayers(siteId, null);
  const flags = useAnomalies(siteId);
  const agg = useTimeSeries(siteId, "los_displacement");
  const pointSeries = useQueries({
    queries: pts.map((p) => ({
      queryKey: ["series", siteId, "los_displacement", p.map((v) => v.toFixed(5)).join(",")],
      queryFn: ({ signal }: { signal: AbortSignal }) => getApi().getTimeSeries(siteId!, "los_displacement", p, signal),
      enabled: !!siteId,
    })),
  });
  const inspects = useQueries({
    queries: pts.map((p) => ({
      queryKey: ["inspect", siteId, p.join(",")],
      queryFn: ({ signal }: { signal: AbortSignal }) => getApi().inspect(siteId!, p, signal),
      enabled: !!siteId,
    })),
  });

  const center = siteCenter(site.data);
  const vel = layers.data?.find((l) => l.kind === "insar.los_velocity");
  const chg = layers.data?.find((l) => l.kind === "insar.velocity_change");
  const inputs: SeriesInput[] = [
    ...(agg.data ? [{ label: t.explorer.facilityMedian, series: agg.data, color: "#9b93ab" }] : []),
    ...pointSeries.flatMap((q, i) => (q.data ? [{ label: `P${i + 1}`, series: q.data, color: POINT_COLORS[i] }] : [])),
  ];
  const window = flags.data?.items[0]?.window ?? null;
  const flagItems = flags.data?.items ?? [];
  const addPoint = (p: [number, number]) => setPts([...pts, p].slice(-5));

  const map = (kind: "insar.los_velocity" | "insar.velocity_change", title: string) => (
    <Panel title={title}>
      <div style={{ position: "relative", height: 330, borderRadius: 6, overflow: "hidden" }}>
        {center && (
          <MapView
            ariaLabel={title}
            sites={site.data ? [site.data] : []}
            selectedSiteId={siteId}
            layers={layers.data ?? []}
            layerState={{
              [kind]: { visible: true, opacity: 0.9 },
              "anomaly.flags": { visible: true, opacity: 1 },
              "aoi.boundary": { visible: true, opacity: 1 },
            }}
            focus={{ key: `${siteId}`, center, zoom: 12.4 }}
            points={pts}
            onMapClick={addPoint}
          />
        )}
      </div>
      {(kind === "insar.los_velocity" ? vel : chg) && (
        <div style={{ marginTop: 8 }}>
          <Legend layer={(kind === "insar.los_velocity" ? vel : chg)!} />
        </div>
      )}
    </Panel>
  );

  return (
    <div className="page">
      <div className="page-head">
        <h1>{t.deformation.title}</h1>
        <p className="lead">{t.deformation.intro}</p>
      </div>
      <div className="row">
        <SitePicker
          siteId={siteId}
          items={items}
          onChange={(id) => {
            setSite(id);
            setPts([]);
          }}
        />
        <span className="small muted">{t.deformation.pickPoint}</span>
        {pts.length > 0 && (
          <button className="btn btn-sm" onClick={() => setPts([])}>
            {t.deformation.clearPoints}
          </button>
        )}
      </div>
      {site.data && !site.data.is_synthetic && (
        <EmptyState title={t.site.noMeasurements}>
          <span>{t.site.noMeasurementsHint}</span>
        </EmptyState>
      )}
      {layers.data && site.data?.is_synthetic && !vel && (
        <EmptyState title={t.status.label.measurement_unavailable}>
          <span>{t.status.description.measurement_unavailable}</span>
        </EmptyState>
      )}
      {vel && (
        <>
          <div className="grid-2">
            {map("insar.los_velocity", t.deformation.velocity)}
            {map("insar.velocity_change", t.deformation.change)}
          </div>
          <Panel
            title={t.site.aggregate}
            right={
              agg.data?.reference?.date && (
                <span className="small muted">{t.charts.reference(agg.data.reference.date)}</span>
              )
            }
          >
            {inputs.length ? (
              <TimeSeriesChart className="chart-lg" inputs={inputs} yName={t.charts.displacement} windows={window} />
            ) : (
              <Loading />
            )}
          </Panel>
          {pts.length > 0 && (
            <Panel title={t.deformation.points}>
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Lat, Lon</th>
                      <th className="num">{t.layer.title["insar.los_velocity"]}</th>
                      <th className="num">{t.layer.title["insar.velocity_change"]}</th>
                      <th className="num">{t.layer.title["insar.coherence"]}</th>
                      <th>{t.common.validObs}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pts.map((p, i) => {
                      const r = inspects[i]?.data;
                      return (
                        <tr key={i}>
                          <td>
                            <span className="swatch" style={{ background: POINT_COLORS[i] }} /> P{i + 1}
                          </td>
                          <td className="num small">
                            {p[1].toFixed(5)}, {p[0].toFixed(5)}
                          </td>
                          <td className="num">
                            {r?.valid ? (
                              `${f.signed(r.velocity)} ± ${f.num(r.sigma)}`
                            ) : (
                              <span className="muted">{t.layer.nodata}</span>
                            )}
                          </td>
                          <td className="num">{r?.valid ? f.signed(r.velocityChange) : "—"}</td>
                          <td className="num">{r ? f.num(r.coherence, 2) : "—"}</td>
                          <td className="num">
                            {r ? t.common.obsCount(r.validObservations, r.totalObservations) : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="small muted" style={{ marginTop: 8 }}>
                {f.unit("mm/yr")} · {t.limitation.los_only}
              </p>
            </Panel>
          )}
          <Panel title={t.site.flags}>
            <EChart
              className="chart-sm"
              ariaLabel={t.site.flags}
              deps={[flagItems.length, siteId, t.locale]}
              build={(th) => ({
                ...baseOption(th, DATA_MODE === "demo" ? t.charts.demo : null),
                grid: { left: 52, right: 16, top: 24, bottom: 28 },
                legend: { top: 0, textStyle: { color: th.muted, fontSize: 11 } },
                xAxis: {
                  type: "category",
                  data: [t.methods.statistical_threshold, t.methods.isolation_forest],
                  ...axisStyle(th),
                },
                yAxis: { type: "value", minInterval: 1, name: t.charts.count, ...axisStyle(th) },
                series: (["open", "in_review", "reviewed"] as const).map((st, i) => ({
                  type: "bar",
                  stack: "s",
                  name: t.reviewState[st],
                  itemStyle: { color: [th.flag, th.geo, th.muted][i] },
                  data: (["statistical_threshold", "isolation_forest"] as const).map(
                    (m) => flagItems.filter((x) => x.method.id === m && x.review_state === st).length,
                  ),
                })),
              })}
            />
            <p className="small muted">{t.review.intro}</p>
          </Panel>
          <ProvenanceBlock p={vel.provenance} />
        </>
      )}
    </div>
  );
}
