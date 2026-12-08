import { useSearchParams } from "react-router";
import { useLayers, useObservations, useSite, useTimeSeries } from "../api/queries";
import { TimeSeriesChart } from "../charts/TimeSeriesChart";
import { EmptyState, Loading, Panel, ProvenanceBlock } from "../components/data";
import { SitePicker, useSiteParam } from "../components/SitePicker";
import { useT } from "../i18n";
import { Legend } from "../map/Legend";
import { MapView } from "../map/MapView";
import { siteCenter } from "./Explorer";

export default function Optical() {
  const t = useT();
  const { siteId, setSite, items } = useSiteParam();
  const [params, setParams] = useSearchParams();
  const date = params.get("t");
  const site = useSite(siteId);
  const s2 = useObservations(siteId ?? undefined, "S2");
  const layers = useLayers(siteId, date);
  const water = useTimeSeries(siteId, "water_area");
  const ndvi = useTimeSeries(siteId, "ndvi_mean");
  const usable = (s2.data?.items ?? []).filter((o) => o.processing_state === "processed");
  const center = siteCenter(site.data);
  const tc = layers.data?.find((l) => l.kind === "s2.truecolor");
  const change = layers.data?.find((l) => l.kind === "change.surface");
  const setDate = (d: string) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        n.set("t", d);
        return n;
      },
      { replace: true },
    );

  return (
    <div className="page">
      <div className="page-head">
        <h1>{t.optical.title}</h1>
        <p className="lead">{t.optical.intro}</p>
      </div>
      <div className="row">
        <SitePicker siteId={siteId} items={items} onChange={setSite} />
        <label className="field">
          {t.explorer.selectedDate} (S2)
          <select className="select" value={tc?.time.start ?? ""} onChange={(e) => setDate(e.target.value)}>
            {usable.map((o) => (
              <option key={o.id} value={o.acquired_at.slice(0, 10)}>
                {o.acquired_at.slice(0, 10)} · ☁ {o.cloud_cover_pct} %
              </option>
            ))}
          </select>
        </label>
        <span className="small muted">
          {t.optical.usable}: {usable.length} / {s2.data?.items.length ?? 0}
        </span>
      </div>
      {site.data && !site.data.is_synthetic && (
        <EmptyState title={t.site.noMeasurements}>
          <span>{t.site.noMeasurementsHint}</span>
        </EmptyState>
      )}
      {site.data?.is_synthetic && center && (
        <div className="grid-2">
          <Panel title={t.layer.title["s2.truecolor"]}>
            <div style={{ position: "relative", height: 320, borderRadius: 6, overflow: "hidden" }}>
              <MapView
                ariaLabel={t.layer.title["s2.truecolor"]}
                sites={[site.data]}
                selectedSiteId={siteId}
                layers={layers.data ?? []}
                layerState={{
                  "s2.truecolor": { visible: true, opacity: 1 },
                  "aoi.boundary": { visible: true, opacity: 1 },
                }}
                focus={{ key: siteId!, center, zoom: 12.4 }}
              />
            </div>
            {tc && (
              <div style={{ marginTop: 8 }}>
                <Legend layer={tc} />
              </div>
            )}
          </Panel>
          <Panel title={t.optical.pair}>
            <div style={{ position: "relative", height: 320, borderRadius: 6, overflow: "hidden" }}>
              <MapView
                ariaLabel={t.optical.pair}
                sites={[site.data]}
                selectedSiteId={siteId}
                layers={layers.data ?? []}
                layerState={{
                  "s2.truecolor": { visible: true, opacity: 0.45 },
                  "change.surface": { visible: true, opacity: 1 },
                  "aoi.boundary": { visible: true, opacity: 1 },
                }}
                focus={{ key: siteId!, center, zoom: 12.4 }}
              />
            </div>
            {change && (
              <div style={{ marginTop: 8 }}>
                <Legend layer={change} />
              </div>
            )}
          </Panel>
        </div>
      )}
      {site.data?.is_synthetic && (
        <div className="grid-2">
          <Panel title={t.optical.water}>
            {water.data ? (
              <TimeSeriesChart
                inputs={[{ label: t.optical.water, series: water.data }]}
                yName={t.charts.waterArea}
                showSigma={false}
              />
            ) : (
              <Loading />
            )}
          </Panel>
          <Panel title={t.optical.ndvi}>
            {ndvi.data ? (
              <TimeSeriesChart
                inputs={[{ label: "NDVI", series: ndvi.data }]}
                yName={t.charts.ndvi}
                showSigma={false}
              />
            ) : (
              <Loading />
            )}
          </Panel>
        </div>
      )}
      {tc && <ProvenanceBlock p={tc.provenance} />}
    </div>
  );
}
