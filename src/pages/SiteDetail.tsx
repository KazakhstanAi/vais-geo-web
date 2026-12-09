import { CheckCircle2, CircleDashed, CircleDot, Download, Map as MapIcon } from "lucide-react";
import { Link, NavLink, useParams } from "react-router";
import type { SiteDetail as Site } from "../api/contracts";
import {
  useAnomalies,
  useJobs,
  useLayers,
  useObservations,
  useQuality,
  useReports,
  useSite,
  useTimeSeries,
} from "../api/queries";
import { TimeSeriesChart } from "../charts/TimeSeriesChart";
import {
  EmptyState,
  ErrorState,
  Freshness,
  Limitations,
  Loading,
  Panel,
  ProvenanceBlock,
  QualityMeter,
  StatusBadge,
  SyntheticChip,
  VerifiedValue,
} from "../components/data";
import { useFormat } from "../components/format";
import { useLocalized, useT } from "../i18n";
import { effectiveStatus } from "../lib/status";
import { RESEARCH_SNAPSHOT_SITES } from "../research/sites";
import { MapView } from "../map/MapView";
import { siteCenter } from "./Explorer";
import { ReportsTable } from "./Reports";
import { FlagsTable } from "./Review";

const TABS = ["overview", "deformation", "optical", "quality", "anomalies", "provenance", "reports"] as const;
type Tab = (typeof TABS)[number];

export default function SiteDetail() {
  const t = useT();
  const name = useLocalized();
  const { siteId = "", tab = "overview" } = useParams();
  const site = useSite(siteId);
  if (site.isLoading)
    return (
      <div className="page">
        <Loading lines={6} />
      </div>
    );
  if (site.error || !site.data)
    return (
      <div className="page">
        <ErrorState error={site.error} onRetry={() => site.refetch()} />
      </div>
    );
  const s = site.data;
  const status = effectiveStatus(s.status, s.freshness.last_acquisition_at, s.freshness.outdated_after_days);
  const active: Tab = (TABS as readonly string[]).includes(tab) ? (tab as Tab) : "overview";
  return (
    <div className="page">
      <nav className="small muted" aria-label="Breadcrumb">
        <Link to="/app/overview">{t.nav.overview}</Link> / {name(s.name)}
      </nav>
      <div className="page-head">
        <h1>{name(s.name)}</h1>
        <StatusBadge status={status} large />
        <SyntheticChip synthetic={s.is_synthetic} />
        <div className="actions">
          <Link className="btn" to={`/app/explorer?site=${s.id}`}>
            <MapIcon size={14} /> {t.common.openInMap}
          </Link>
        </div>
        <p className="lead small">
          {t.objectType[s.type]} · {t.common.lastAcquisition}:{" "}
          <Freshness iso={s.freshness.last_acquisition_at} thresholdDays={s.freshness.outdated_after_days} /> ·{" "}
          {t.site.geometry}:{" "}
          {s.geometries.some((g) => g.role === "facility_boundary")
            ? t.geometryRole.facility_boundary
            : s.location
              ? t.site.geometryPointOnly
              : t.site.geometryNone}
        </p>
      </div>
      <div className="tabs" role="navigation" aria-label="Object sections">
        {TABS.map((k) => (
          <NavLink
            key={k}
            to={`/app/sites/${s.id}/${k === "overview" ? "" : k}`}
            end
            aria-current={active === k ? "page" : undefined}
          >
            {t.site.tabs[k]}
          </NavLink>
        ))}
      </div>
      {active === "overview" && <OverviewTab s={s} status={status} />}
      {active === "deformation" && <DeformationTab s={s} />}
      {active === "optical" && <OpticalTab s={s} />}
      {active === "quality" && <QualityTab s={s} />}
      {active === "anomalies" && (s.is_synthetic ? <FlagsTable siteId={s.id} /> : <NoMeasurements s={s} />)}
      {active === "provenance" && <ProvenanceTab s={s} />}
      {active === "reports" && (s.is_synthetic ? <ReportsTable siteId={s.id} /> : <NoMeasurements s={s} />)}
    </div>
  );
}

/** Registry-derived readiness checklist. Never implies results; only shows what is verified. */
function Readiness({ s }: { s: Site }) {
  const t = useT();
  const loc = s.location;
  const hasBoundary = s.geometries.some(
    (g) => (g.role === "facility_boundary" || g.role === "analysis_aoi") && g.verification === "verified",
  );
  const processed = (s.valid_observations ?? 0) > 0;
  const gates: { label: string; done: boolean; partial?: boolean; detail?: string }[] = [
    {
      label: t.site.gateLocation,
      done: loc?.verification === "verified",
      partial: loc?.verification === "provisional",
      detail: loc
        ? loc.verification === "provisional"
          ? t.site.gateLocationProvisional
          : undefined
        : t.site.geometryNone,
    },
    { label: t.site.gateBoundary, done: hasBoundary },
    { label: t.site.gateCoverage, done: processed, detail: processed ? undefined : t.site.gatePublishedByEngine },
    { label: t.site.gateProducts, done: processed, detail: processed ? undefined : t.site.gatePublishedByEngine },
    { label: t.site.gateSeries, done: processed && (s.valid_observations ?? 0) >= 15 },
  ];
  return (
    <Panel title={t.site.readinessTitle}>
      <p className="small muted" style={{ marginBottom: 12 }}>
        {t.site.readinessIntro}
      </p>
      <ul className="readiness">
        {gates.map((g) => (
          <li key={g.label}>
            {g.done ? (
              <CheckCircle2 size={18} className="mark-ok" aria-label={t.site.gateDone} />
            ) : g.partial ? (
              <CircleDot size={18} className="mark-no" aria-label={t.verification.provisional} />
            ) : (
              <CircleDashed size={18} className="mark-no" aria-label={t.site.gateOpen} />
            )}
            <span>
              {g.label}{" "}
              <span className="small muted">
                — {g.done ? t.site.gateDone : g.partial ? t.verification.provisional : t.site.gateOpen}
              </span>
            </span>
            {g.detail && <span className="detail">{g.detail}</span>}
          </li>
        ))}
      </ul>
      {RESEARCH_SNAPSHOT_SITES[s.id] && (
        <div className="research-banner site-research-note" data-testid="site-research-link">
          <span className="chip chip-research">{t.researchMode.chip}</span>
          <p className="small">{t.researchMode.siteNote}</p>
          <Link className="btn btn-sm" to="/app/explorer?mode=research">
            {t.researchMode.openInExplorer}
          </Link>
        </div>
      )}
      <p className="small" style={{ marginTop: 12 }}>
        <Link to="/app/research">{t.site.methodLink}</Link>
      </p>
    </Panel>
  );
}

function NoMeasurements({ s }: { s?: Site }) {
  const t = useT();
  if (s && !s.is_synthetic) return <Readiness s={s} />;
  return (
    <EmptyState title={t.site.noMeasurements}>
      <span>{t.site.noMeasurementsHint}</span>
    </EmptyState>
  );
}

function OverviewTab({ s, status }: { s: Site; status: Site["status"] }) {
  const t = useT();
  const f = useFormat();
  const layers = useLayers(s.id, null);
  const series = useTimeSeries(s.is_synthetic ? s.id : null, "los_displacement");
  const flags = useAnomalies(s.is_synthetic ? s.id : null);
  const center = siteCenter(s);
  return (
    <div className="grid-main-side">
      <div className="stack">
        <Panel title={t.common.status}>
          <p>
            {status === "no_anomaly_detected" && s.status_period && s.valid_observations
              ? t.status.noAnomalySentence(s.valid_observations, s.status_period.from, s.status_period.to)
              : t.status.description[status]}
          </p>
          {s.status_reason && <p className="small muted">{t.status.reason[s.status_reason] ?? s.status_reason}</p>}
        </Panel>
        {!center && (
          <div className="empty-figure" role="img" aria-label={t.site.noMapTitle}>
            <div className="stack" style={{ justifyItems: "center", maxWidth: 420 }}>
              <strong style={{ color: "var(--fg)" }}>{t.site.noMapTitle}</strong>
              <span className="small">{t.site.noMapText}</span>
            </div>
          </div>
        )}
        {center && (
          <div className="panel" style={{ position: "relative", height: 340, overflow: "hidden" }}>
            <MapView
              ariaLabel={t.explorer.mapLabel}
              sites={[s]}
              selectedSiteId={s.id}
              layers={layers.data ?? []}
              layerState={{
                "insar.los_velocity": { visible: true, opacity: 0.85 },
                "aoi.boundary": { visible: true, opacity: 1 },
                "anomaly.flags": { visible: true, opacity: 1 },
              }}
              focus={{ key: s.id, center, zoom: s.is_synthetic ? 12.4 : 10.5 }}
            />
          </div>
        )}
        {s.is_synthetic ? (
          <Panel
            title={t.site.aggregate}
            right={
              series.data?.reference?.date && (
                <span className="small muted">{t.charts.reference(series.data.reference.date)}</span>
              )
            }
          >
            {series.isLoading && <Loading />}
            {series.data && (
              <TimeSeriesChart
                inputs={[{ label: t.explorer.facilityMedian, series: series.data }]}
                yName={t.charts.displacement}
                windows={flags.data?.items[0]?.window}
              />
            )}
          </Panel>
        ) : (
          <NoMeasurements s={s} />
        )}
      </div>
      <div className="stack">
        <Panel title={t.site.info}>
          <dl className="dl">
            <dt>{t.site.country}</dt>
            <dd>
              <VerifiedValue field={s.info.country} />
            </dd>
            <dt>{t.site.region}</dt>
            <dd>
              <VerifiedValue field={s.info.region} />
            </dd>
            <dt>{t.site.operator}</dt>
            <dd>
              <VerifiedValue field={s.info.operator} />
            </dd>
            <dt>{t.site.operationalStatus}</dt>
            <dd>
              <VerifiedValue field={s.info.operational_status} />
            </dd>
            <dt>{t.site.geometry}</dt>
            <dd>
              {s.geometries.length === 0 && <span className="muted">{t.site.geometryNone}</span>}
              {s.geometries.map((g) => (
                <div key={g.id} className="small">
                  {t.geometryRole[g.role]} ·{" "}
                  <span className={g.verification === "verified" ? "" : "fresh-old"}>
                    {t.verification[g.verification]}
                  </span>
                  {g.geometry?.type === "Point" && (
                    <span className="num muted">
                      {" "}
                      · {(g.geometry.coordinates as number[]).map((c) => c.toFixed(5)).join(", ")}
                    </span>
                  )}
                  {g.method && <div className="muted">{g.method}</div>}
                  {g.sources.map((src, i) =>
                    src.url ? (
                      <div key={i}>
                        <a href={src.url} target="_blank" rel="noreferrer">
                          {src.title}
                        </a>
                      </div>
                    ) : null,
                  )}
                </div>
              ))}
            </dd>
            <dt>{t.site.sensors}</dt>
            <dd>{s.monitoring.sensors.join(", ") || "—"}</dd>
            {s.monitoring.orbit_geometries.map((o) => (
              <span key={o.relative_orbit} style={{ display: "contents" }}>
                <dt>{t.site.orbit}</dt>
                <dd className="num">
                  {o.platform} · {o.direction} · #{o.relative_orbit} · {f.num(o.incidence_deg ?? null)}°
                </dd>
              </span>
            ))}
          </dl>
        </Panel>
        <Panel title={t.site.limitations}>
          <Limitations codes={s.limitations} />
        </Panel>
      </div>
    </div>
  );
}

function DeformationTab({ s }: { s: Site }) {
  const t = useT();
  const f = useFormat();
  const layers = useLayers(s.is_synthetic ? s.id : null, null);
  const series = useTimeSeries(s.is_synthetic ? s.id : null, "los_displacement");
  const flags = useAnomalies(s.is_synthetic ? s.id : null);
  if (!s.is_synthetic) return <NoMeasurements s={s} />;
  const vel = layers.data?.find((l) => l.kind === "insar.los_velocity");
  if (layers.data && !vel)
    return (
      <EmptyState title={t.status.label.measurement_unavailable}>
        <span>{t.status.description.measurement_unavailable}</span>
      </EmptyState>
    );
  const w = flags.data?.items[0]?.window;
  return (
    <div className="stack">
      <Panel title={t.site.aggregate}>
        {series.data && (
          <TimeSeriesChart
            className="chart-lg"
            inputs={[{ label: t.explorer.facilityMedian, series: series.data }]}
            yName={t.charts.displacement}
            windows={w}
          />
        )}
        {series.data?.reference?.date && (
          <p className="small muted">
            {t.charts.reference(series.data.reference.date)} · {t.limitation.relative_to_reference}
          </p>
        )}
      </Panel>
      {w && (
        <Panel title={t.site.velocityWindows}>
          <dl className="dl num">
            <dt>{t.site.windowA}</dt>
            <dd>
              {w.a.from} → {w.a.to}
            </dd>
            <dt>{t.site.windowB}</dt>
            <dd>
              {w.b.from} → {w.b.to}
            </dd>
          </dl>
          <p className="small muted" style={{ marginTop: 8 }}>
            {t.review.featureName}. {f.unit("mm/yr")}.
          </p>
          <Link className="btn btn-sm" style={{ marginTop: 8 }} to={`/app/deformation?site=${s.id}`}>
            {t.deformation.title}
          </Link>
        </Panel>
      )}
      {vel && <ProvenanceBlock p={vel.provenance} />}
    </div>
  );
}

function OpticalTab({ s }: { s: Site }) {
  const t = useT();
  const water = useTimeSeries(s.is_synthetic ? s.id : null, "water_area");
  const ndvi = useTimeSeries(s.is_synthetic ? s.id : null, "ndvi_mean");
  if (!s.is_synthetic) return <NoMeasurements s={s} />;
  return (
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
          <TimeSeriesChart inputs={[{ label: "NDVI", series: ndvi.data }]} yName={t.charts.ndvi} showSigma={false} />
        ) : (
          <Loading />
        )}
      </Panel>
    </div>
  );
}

function QualityTab({ s }: { s: Site }) {
  const t = useT();
  const q = useQuality(s.id);
  if (q.isLoading) return <Loading />;
  if (!q.data) return <ErrorState error={q.error} />;
  const d = q.data;
  return (
    <div className="grid-2">
      <Panel title={t.common.quality}>
        <dl className="dl">
          <dt>{t.common.period}</dt>
          <dd className="num">{d.period ? `${d.period.from} → ${d.period.to}` : "—"}</dd>
          <dt>{t.common.validObs}</dt>
          <dd>
            <QualityMeter
              value={d.acquisitions.valid}
              max={Math.max(d.acquisitions.available, d.required_valid_observations)}
              threshold={d.required_valid_observations}
            />
            <span className="small muted">
              ≥ {d.required_valid_observations} · {t.processing.processed}: {d.acquisitions.processed} ·{" "}
              {t.processing.excluded}: {d.acquisitions.excluded} · {t.processing.failed}: {d.acquisitions.failed}
            </span>
          </dd>
          <dt>{t.layer.title["insar.coherence"]}</dt>
          <dd>
            <QualityMeter value={d.coherence.mean} max={1} threshold={d.coherence.threshold} />
            <span className="small muted">
              p10 {d.coherence.p10 ?? "—"} · threshold {d.coherence.threshold}
            </span>
          </dd>
          <dt>{t.common.coverage}</dt>
          <dd>
            <QualityMeter value={d.coverage_pct} max={100} />
          </dd>
        </dl>
      </Panel>
      <Panel title={t.site.limitations}>
        <ul className="bullets small">
          {d.notes.map((n) => (
            <li key={n.code} className={n.severity === "warning" ? "fresh-old" : undefined}>
              {t.qualityNote[n.code] ?? n.code}
            </li>
          ))}
        </ul>
        <div style={{ marginTop: 10 }}>
          <Limitations codes={s.limitations} />
        </div>
      </Panel>
    </div>
  );
}

function ProvenanceTab({ s }: { s: Site }) {
  const t = useT();
  const obs = useObservations(s.id);
  const jobs = useJobs(s.id);
  const layers = useLayers(s.is_synthetic ? s.id : null, null);
  const reports = useReports(s.id);
  if (!s.is_synthetic) return <NoMeasurements s={s} />;
  return (
    <div className="stack">
      <Panel title={t.site.runs}>
        <div className="stack">
          {(layers.data ?? [])
            .filter((l) => l.kind.startsWith("insar") || l.kind === "s2.truecolor")
            .map((l) => (
              <div key={l.id}>
                <strong className="small">{t.layer.title[l.kind]}</strong>
                <ProvenanceBlock p={l.provenance} />
              </div>
            ))}
        </div>
      </Panel>
      <Panel
        title={t.site.acquisitionHistory}
        right={<span className="small muted">{t.acquisitions.count(obs.data?.items.length ?? 0)}</span>}
      >
        <p className="small">
          <Link to={`/app/acquisitions?site=${s.id}`}>{t.acquisitions.title}</Link> ·{" "}
          <Link to={`/app/processing?site=${s.id}`}>{t.processingPage.title}</Link> ({jobs.data?.items.length ?? 0}) ·{" "}
          <Link to={`/app/reports?site=${s.id}`}>
            <Download size={12} /> {t.reports.title}
          </Link>{" "}
          ({reports.data?.items.length ?? 0})
        </p>
      </Panel>
    </div>
  );
}
