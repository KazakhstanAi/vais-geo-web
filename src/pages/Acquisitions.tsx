import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { useObservations, useSites } from "../api/queries";
import { ErrorState, Loading, Panel, SyntheticChip } from "../components/data";
import { useLocalized, useT } from "../i18n";
import { downloadText, exportName, toCsv } from "../lib/csv";

export default function Acquisitions() {
  const t = useT();
  const name = useLocalized();
  const [params, setParams] = useSearchParams();
  const site = params.get("site") ?? "";
  const sensor = (params.get("sensor") ?? "") as "" | "S1" | "S2";
  const state = params.get("state") ?? "";
  const set = (k: string, v: string) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (v) n.set(k, v);
        else n.delete(k);
        return n;
      },
      { replace: true },
    );
  const sites = useSites();
  const obs = useObservations(site || undefined, sensor || undefined);
  const rows = useMemo(
    () => (obs.data?.items ?? []).filter((o) => !state || o.processing_state === state),
    [obs.data, state],
  );
  const siteName = (id: string) => name(sites.data?.items.find((s) => s.id === id)?.name ?? { en: id });
  const exportCsv = () => {
    const synthetic = rows.some((r) => r.is_synthetic);
    downloadText(
      exportName("vais-geo_acquisitions", synthetic),
      toCsv(
        {
          product: "VAIS GeoAI acquisition catalogue",
          synthetic: String(synthetic),
          exported_at: new Date().toISOString(),
        },
        [
          "acquired_at_utc",
          "site_id",
          "sensor",
          "product_id",
          "orbit_direction",
          "relative_orbit",
          "cloud_cover_pct",
          "coherence_mean",
          "processing_state",
          "reason",
        ],
        rows.map((o) => [
          o.acquired_at,
          o.site_id,
          o.sensor,
          o.product_id,
          o.orbit?.direction ?? null,
          o.orbit?.relative_orbit ?? null,
          o.cloud_cover_pct ?? null,
          o.quality?.coherence_mean ?? null,
          o.processing_state,
          o.exclusion_reason ?? null,
        ]),
      ),
    );
  };
  return (
    <div className="page">
      <div className="page-head">
        <h1>{t.acquisitions.title}</h1>
        <div className="actions">
          <button className="btn" onClick={exportCsv} disabled={!rows.length}>
            {t.common.exportCsv}
          </button>
        </div>
        <p className="lead">{t.acquisitions.intro}</p>
      </div>
      <div className="row">
        <label className="field">
          {t.common.site}
          <select className="select" value={site} onChange={(e) => set("site", e.target.value)}>
            <option value="">{t.common.all}</option>
            {(sites.data?.items ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {name(s.name)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {t.common.sensor}
          <select className="select" value={sensor} onChange={(e) => set("sensor", e.target.value)}>
            <option value="">{t.common.all}</option>
            <option value="S1">Sentinel-1</option>
            <option value="S2">Sentinel-2</option>
          </select>
        </label>
        <label className="field">
          {t.common.state}
          <select className="select" value={state} onChange={(e) => set("state", e.target.value)}>
            <option value="">{t.common.all}</option>
            {(["processed", "queued", "excluded", "failed"] as const).map((s) => (
              <option key={s} value={s}>
                {t.processing[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Panel title={t.acquisitions.count(rows.length)}>
        {obs.isLoading && <Loading />}
        {obs.error && <ErrorState error={obs.error} onRetry={() => obs.refetch()} />}
        <div className="table-wrap" style={{ maxHeight: "65vh" }}>
          <table className="data">
            <thead>
              <tr>
                <th>{t.common.date} (UTC)</th>
                <th>{t.common.site}</th>
                <th>{t.common.sensor}</th>
                <th>{t.acquisitions.product}</th>
                <th className="num">{t.acquisitions.cloud}</th>
                <th className="num">{t.acquisitions.coherence}</th>
                <th>{t.common.state}</th>
                <th>{t.acquisitions.reason}</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 400).map((o) => (
                <tr key={o.id}>
                  <td className="num">{o.acquired_at.slice(0, 16).replace("T", " ")}</td>
                  <td>
                    {siteName(o.site_id)} <SyntheticChip synthetic={o.is_synthetic} />
                  </td>
                  <td>
                    {o.sensor}
                    {o.orbit && (
                      <span className="muted small">
                        {" "}
                        · {o.orbit.direction === "descending" ? "D" : "A"}
                        {o.orbit.relative_orbit}
                      </span>
                    )}
                  </td>
                  <td className="mono">{o.product_id}</td>
                  <td className="num">{o.cloud_cover_pct != null ? `${o.cloud_cover_pct} %` : "—"}</td>
                  <td className="num">{o.quality?.coherence_mean ?? "—"}</td>
                  <td className={o.processing_state === "failed" ? "fresh-old" : undefined}>
                    {t.processing[o.processing_state]}
                    {o.processing_state === "processed" && o.quality?.valid === false && (
                      <span className="muted small"> · γ &lt; 0.35</span>
                    )}
                  </td>
                  <td className="small muted">
                    {o.exclusion_reason ? (t.exclusion[o.exclusion_reason] ?? o.exclusion_reason) : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
