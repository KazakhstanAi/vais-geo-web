import { AlertTriangle, CircleDashed, CircleSlash, Clock, History, Layers } from "lucide-react";
import { useMemo } from "react";
import { Link, useNavigate } from "react-router";
import type { MonitoringStatus, SiteSummary } from "../api/contracts";
import { useObservations, useSites } from "../api/queries";
import { EChart, axisStyle, baseOption } from "../charts/EChart";
import { ErrorState, Freshness, Loading, Panel, QualityMeter, StatusBadge, SyntheticChip } from "../components/data";
import { useFormat } from "../components/format";
import { useLocalized, useT } from "../i18n";
import { ageInDays } from "../lib/dates";
import { effectiveStatus, STATUS_PRIORITY } from "../lib/status";
import { MapView } from "../map/MapView";
import { DATA_MODE } from "../api/client";

export function useEffectiveSites(items: SiteSummary[] | undefined) {
  return useMemo(
    () =>
      (items ?? [])
        .map((s) => ({
          ...s,
          status: effectiveStatus(s.status, s.freshness.last_acquisition_at, s.freshness.outdated_after_days),
        }))
        .sort((a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status]),
    [items],
  );
}

export default function Overview() {
  const t = useT();
  const f = useFormat();
  const name = useLocalized();
  const navigate = useNavigate();
  const sites = useSites();
  const s1 = useObservations(undefined, "S1");
  const list = useEffectiveSites(sites.data?.items);
  const count = (st: MonitoringStatus) => list.filter((s) => s.status === st).length;
  const withData = list.filter((s) => s.freshness.last_acquisition_at);
  const latest =
    withData
      .map((s) => s.freshness.last_acquisition_at!)
      .sort()
      .at(-1) ?? null;
  const oldest = withData.map((s) => s.freshness.last_acquisition_at!).sort()[0] ?? null;
  const recent = (s1.data?.items ?? []).slice(0, 8);

  const calendar = useMemo(() => {
    const rows = list.filter((s) => s.is_synthetic);
    const months = new Set<string>();
    const cells = new Map<string, number>();
    for (const o of s1.data?.items ?? []) {
      const m = o.acquired_at.slice(0, 7);
      months.add(m);
      const k = `${o.site_id}|${m}`;
      if (o.processing_state === "processed" && o.quality?.valid) cells.set(k, (cells.get(k) ?? 0) + 1);
      else if (!cells.has(k)) cells.set(k, 0);
    }
    const ms = [...months].sort();
    return { rows, months: ms, cells };
  }, [list, s1.data]);

  if (sites.isLoading)
    return (
      <div className="page">
        <Loading lines={5} />
      </div>
    );
  if (sites.error)
    return (
      <div className="page">
        <ErrorState error={sites.error} onRetry={() => sites.refetch()} />
      </div>
    );

  const tiles: { label: string; value: number | string; icon?: React.ReactNode; to: string; sub?: string }[] = [
    { label: t.overview.objects, value: list.length, icon: <Layers size={13} />, to: "/app/explorer" },
    {
      label: t.overview.needsReview,
      value: count("flagged_for_review"),
      icon: <AlertTriangle size={13} />,
      to: "/app/review",
    },
    { label: t.overview.outdated, value: count("data_outdated"), icon: <History size={13} />, to: "/app/explorer" },
    { label: t.overview.pending, value: count("processing_pending"), icon: <Clock size={13} />, to: "/app/processing" },
    {
      label: t.overview.unavailable,
      value: count("measurement_unavailable"),
      icon: <CircleSlash size={13} />,
      to: "/app/processing",
    },
    {
      label: t.overview.insufficient,
      value: count("insufficient_data"),
      icon: <CircleDashed size={13} />,
      to: "/app/explorer",
    },
    {
      label: t.overview.latestS1,
      value: f.date(latest),
      to: "/app/acquisitions",
      sub: latest ? t.common.daysAgo(ageInDays(latest)!) : undefined,
    },
    {
      label: t.overview.oldest,
      value: f.date(oldest),
      to: "/app/acquisitions",
      sub: oldest ? t.common.daysAgo(ageInDays(oldest)!) : undefined,
    },
  ];

  return (
    <div className="page">
      <div className="page-head">
        <h1>{t.overview.title}</h1>
        <span className="actions small muted num">{t.common.dataAsOf(sites.data!.data_as_of.slice(0, 10))}</span>
      </div>
      <div className="tiles" role="list">
        {tiles.map((x) => (
          <Link key={x.label} to={x.to} className="tile" role="listitem">
            <span className="label">
              {x.icon}
              {x.label}
            </span>
            <span className="value">{x.value}</span>
            {x.sub && <span className="sub">{x.sub}</span>}
          </Link>
        ))}
      </div>
      <div className="grid-main-side">
        <Panel title={t.overview.table}>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>{t.common.status}</th>
                  <th>{t.common.site}</th>
                  <th>{t.common.type}</th>
                  <th>{t.common.lastAcquisition}</th>
                  <th>{t.common.coverage}</th>
                  <th className="num">{t.overview.openFlags}</th>
                </tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <StatusBadge status={s.status} />
                    </td>
                    <td>
                      <Link to={`/app/sites/${s.id}`}>{name(s.name)}</Link> <SyntheticChip synthetic={s.is_synthetic} />
                    </td>
                    <td className="small">{t.objectType[s.type]}</td>
                    <td>
                      <Freshness
                        iso={s.freshness.last_acquisition_at}
                        thresholdDays={s.freshness.outdated_after_days}
                      />
                    </td>
                    <td style={{ minWidth: 120 }}>
                      <QualityMeter value={s.coverage_pct} max={100} />
                    </td>
                    <td className="num">{s.is_synthetic ? s.open_flags : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted" style={{ marginTop: 10 }}>
            {t.overview.registryNote}
          </p>
        </Panel>
        <div className="stack">
          <Panel title={t.overview.map}>
            <div style={{ position: "relative", height: 260 }}>
              <MapView
                ariaLabel={t.overview.map}
                sites={list}
                selectedSiteId={null}
                layers={[]}
                layerState={{}}
                focus={{ key: "overview", center: [65.2, 50.2], zoom: 4.1 }}
                onSiteClick={(id) => navigate(`/app/explorer?site=${id}`)}
              />
            </div>
          </Panel>
          <Panel title={t.overview.recent}>
            {s1.isLoading && <Loading />}
            <ul className="plain stack" style={{ gap: 6 }}>
              {recent.map((o) => (
                <li key={o.id} className="row small" style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
                  <span className="num">{o.acquired_at.slice(0, 10)}</span>
                  <span className="muted">
                    {o.sensor} {o.orbit?.direction === "descending" ? "desc" : "asc"} {o.orbit?.relative_orbit}
                  </span>
                  <span>{name(list.find((s) => s.id === o.site_id)?.name ?? { en: o.site_id })}</span>
                  <span className={o.processing_state === "failed" ? "fresh-old" : "muted"}>
                    {t.processing[o.processing_state]}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
      {calendar.rows.length > 0 && (
        <Panel title={t.overview.coverageCalendar}>
          <EChart
            className="chart-sm"
            ariaLabel={t.overview.coverageCalendar}
            deps={[calendar.months.join(), calendar.rows.length, t.locale]}
            build={(th) => ({
              ...baseOption(th, DATA_MODE === "demo" ? t.charts.demo : null),
              grid: { left: 150, right: 16, top: 8, bottom: 28 },
              tooltip: {
                trigger: "item",
                backgroundColor: th.surface,
                borderColor: th.line,
                textStyle: { color: th.fg },
              },
              xAxis: { type: "category", data: calendar.months, ...axisStyle(th), splitLine: { show: false } },
              yAxis: {
                type: "category",
                data: calendar.rows.map((r) => name(r.name)),
                ...axisStyle(th),
                splitLine: { show: false },
              },
              visualMap: { show: false, min: 0, max: 3, inRange: { color: [th.line, th.accent] } },
              series: [
                {
                  type: "heatmap",
                  data: calendar.rows.flatMap((r, yi) =>
                    calendar.months.map((m, xi) => [xi, yi, calendar.cells.get(`${r.id}|${m}`) ?? 0]),
                  ),
                  label: { show: true, color: th.fg, fontSize: 10 },
                  itemStyle: { borderColor: th.surface, borderWidth: 2 },
                },
              ],
            })}
          />
          <p className="small muted">{t.limitation.seasonal_snow}</p>
        </Panel>
      )}
    </div>
  );
}
