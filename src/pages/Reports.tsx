import { Download } from "lucide-react";
import { getApi, DATA_MODE } from "../api/client";
import type { Report } from "../api/contracts";
import { useReports } from "../api/queries";
import { EmptyState, ErrorState, Loading, Panel, SyntheticChip } from "../components/data";
import { SitePicker, useSiteParam } from "../components/SitePicker";
import { useLocalized, useT, type Dict } from "../i18n";
import { downloadText, exportName, toCsv } from "../lib/csv";

/** Builds the CSV for a report from adapter data. In live mode the backend generates reports. */
async function buildReport(r: Report, t: Dict): Promise<string> {
  const api = getApi();
  const site = await api.getSite(r.site_id);
  const meta = {
    product: "VAIS GeoAI report",
    report: `${r.id} (${t.reports.kind[r.kind] ?? r.kind})`,
    object: `${site.name.en} [${site.id}]`,
    period_utc: `${r.period.from} to ${r.period.to}`,
    data_version: r.data_version,
    synthetic: String(r.is_synthetic),
    ...(r.is_synthetic ? { warning: "DEMO - synthetic data, not measurements" } : {}),
    limitations: site.limitations.map((c) => t.limitation[c]).join(" | "),
    generated_at: new Date().toISOString(),
  };
  if (r.kind === "monitoring_summary") {
    const [q, flags] = await Promise.all([api.getQuality(site.id), api.listAnomalies(site.id)]);
    return toCsv(
      meta,
      ["field", "value"],
      [
        ["status", site.status],
        ["status_period", site.status_period ? `${site.status_period.from}/${site.status_period.to}` : null],
        ["last_acquisition_at", site.freshness.last_acquisition_at],
        ["valid_observations", q.acquisitions.valid],
        ["required_valid_observations", q.required_valid_observations],
        ["coherence_mean", q.coherence.mean],
        ["coverage_pct", q.coverage_pct],
        ["open_flags", flags.items.filter((f) => f.review_state === "open" || f.review_state === "in_review").length],
      ],
    );
  }
  const s = await api.getTimeSeries(site.id, "los_displacement", null);
  const pts = (s?.points ?? []).filter((p) => p.t >= r.period.from && p.t <= r.period.to);
  return toCsv(
    {
      ...meta,
      series: "LOS displacement, facility median",
      unit: "mm",
      reference_date: s?.reference?.date ?? "",
      run: s?.provenance.processing_run_id ?? "",
    },
    ["date_utc", "los_displacement_mm", "sigma_mm", "valid", "observation_id"],
    pts.map((p) => [p.t, p.value, p.sigma, String(p.valid), p.observation_id]),
  );
}

export function ReportsTable({ siteId }: { siteId: string | null }) {
  const t = useT();
  const reports = useReports(siteId);
  if (reports.isLoading) return <Loading />;
  if (reports.error) return <ErrorState error={reports.error} onRetry={() => reports.refetch()} />;
  if (!reports.data?.items.length) return <EmptyState title={t.site.noMeasurements} />;
  return (
    <Panel title={t.reports.title}>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>{t.common.type}</th>
              <th>{t.common.period}</th>
              <th>{t.reports.dataVersion}</th>
              <th>Format</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {reports.data.items.map((r) => (
              <tr key={r.id}>
                <td>
                  {t.reports.kind[r.kind]} <SyntheticChip synthetic={r.is_synthetic} />
                </td>
                <td className="num small">
                  {r.period.from} → {r.period.to}
                </td>
                <td className="mono">{r.data_version}</td>
                <td>CSV</td>
                <td>
                  <button
                    className="btn btn-sm"
                    onClick={async () =>
                      downloadText(exportName(`vais-geo_${r.id}`, r.is_synthetic), await buildReport(r, t))
                    }
                  >
                    <Download size={13} /> {t.reports.download}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export default function Reports() {
  const t = useT();
  const { siteId, setSite, items } = useSiteParam();
  useLocalized();
  return (
    <div className="page">
      <div className="page-head">
        <h1>{t.reports.title}</h1>
        <p className="lead">{t.reports.intro}</p>
      </div>
      <SitePicker
        siteId={siteId}
        items={items.filter((s) => s.is_synthetic || DATA_MODE === "live")}
        onChange={setSite}
      />
      <ReportsTable siteId={siteId} />
    </div>
  );
}
