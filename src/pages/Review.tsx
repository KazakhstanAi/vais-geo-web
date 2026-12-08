import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { DATA_MODE } from "../api/client";
import type { AnomalyFlag, ReviewState } from "../api/contracts";
import { useAnomalies, useLayers, useSession, useSites, useTimeSeries } from "../api/queries";
import { TimeSeriesChart } from "../charts/TimeSeriesChart";
import {
  EmptyState,
  ErrorState,
  Loading,
  Panel,
  ProvenanceBlock,
  QualityMeter,
  SyntheticChip,
} from "../components/data";
import { useFormat } from "../components/format";
import { useLocalized, useT } from "../i18n";
import { downloadText, exportName, toCsv } from "../lib/csv";
import { MapView } from "../map/MapView";
import { useReviewStore, type ReviewEvent } from "../state/review";

const NO_EVENTS: ReviewEvent[] = [];

function useFlagState() {
  const states = useReviewStore((s) => s.states);
  return (f: AnomalyFlag): ReviewState => states[f.id] ?? f.review_state;
}

export function FlagsTable({ siteId }: { siteId: string }) {
  const t = useT();
  const f = useFormat();
  const flags = useAnomalies(siteId);
  const state = useFlagState();
  if (flags.isLoading) return <Loading />;
  if (flags.error) return <ErrorState error={flags.error} />;
  if (!flags.data?.items.length) return <EmptyState title={t.review.empty} />;
  return (
    <Panel title={t.site.flags}>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>ID</th>
              <th>{t.common.method}</th>
              <th>{t.site.windowB}</th>
              <th className="num">{t.review.feature}</th>
              <th className="num">Score</th>
              <th>{t.common.state}</th>
            </tr>
          </thead>
          <tbody>
            {flags.data.items.map((x) => (
              <tr key={x.id}>
                <td className="mono">
                  <Link to={`/app/review?site=${siteId}&flag=${x.id}`}>{x.id}</Link>
                </td>
                <td>{t.methods[x.method.id]}</td>
                <td className="num small">
                  {x.window.b.from} → {x.window.b.to}
                </td>
                <td className="num">
                  {f.signed(x.feature.value)} {f.unit("mm/yr")}
                </td>
                <td className="num">{f.num(x.anomaly_score, 2)}</td>
                <td>{t.reviewState[state(x)]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted" style={{ marginTop: 8 }}>
        {t.review.intro}
      </p>
    </Panel>
  );
}

export default function Review() {
  const t = useT();
  const f = useFormat();
  const name = useLocalized();
  const [params, setParams] = useSearchParams();
  const siteFilter = params.get("site") ?? "";
  const methodFilter = params.get("method") ?? "";
  const stateFilter = params.get("state") ?? "";
  const flagId = params.get("flag");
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
  const flags = useAnomalies(null);
  const sites = useSites();
  const state = useFlagState();
  const list = useMemo(
    () =>
      (flags.data?.items ?? [])
        .filter(
          (x) =>
            (!siteFilter || x.site_id === siteFilter) &&
            (!methodFilter || x.method.id === methodFilter) &&
            (!stateFilter || state(x) === stateFilter),
        )
        .sort(
          (a, b) =>
            Number(state(a) === "reviewed") - Number(state(b) === "reviewed") || b.anomaly_score - a.anomaly_score,
        ),
    [flags.data, siteFilter, methodFilter, stateFilter, state],
  );
  const selected = list.find((x) => x.id === flagId) ?? (flags.data?.items ?? []).find((x) => x.id === flagId) ?? null;
  const siteName = (id: string) => name(sites.data?.items.find((s) => s.id === id)?.name ?? { en: id });

  const exportCsv = () => {
    const synthetic = list.some((x) => x.is_synthetic);
    const csv = toCsv(
      {
        product: "VAIS GeoAI anomaly flags",
        mode: DATA_MODE,
        synthetic: String(synthetic),
        note: "anomaly_score is method-relative and is not a probability. Screening is not a safety assessment.",
        exported_at: new Date().toISOString(),
      },
      [
        "flag_id",
        "site_id",
        "method",
        "method_version",
        "calibration_flag_rate",
        "lon",
        "lat",
        "window_a_from",
        "window_a_to",
        "window_b_from",
        "window_b_to",
        "feature",
        "feature_value_mm_per_yr",
        "anomaly_score",
        "coherence_mean",
        "valid_observations",
        "review_state",
        "processing_run_id",
      ],
      list.map((x) => [
        x.id,
        x.site_id,
        x.method.id,
        x.method.version,
        x.method.calibration_flag_rate,
        x.geometry.coordinates[0]!,
        x.geometry.coordinates[1]!,
        x.window.a.from,
        x.window.a.to,
        x.window.b.from,
        x.window.b.to,
        x.feature.name,
        x.feature.value,
        x.anomaly_score,
        x.quality.coherence_mean,
        x.quality.valid_observations,
        state(x),
        x.provenance.processing_run_id,
      ]),
    );
    downloadText(exportName("vais-geo_flags", synthetic), csv);
  };

  return (
    <div className="page">
      <div className="page-head">
        <h1>{t.review.title}</h1>
        <div className="actions">
          <button className="btn" onClick={exportCsv} disabled={!list.length}>
            {t.review.exportFindings}
          </button>
        </div>
        <p className="lead">{t.review.intro}</p>
      </div>
      <div className="row">
        <label className="field">
          {t.common.site}
          <select className="select" value={siteFilter} onChange={(e) => set("site", e.target.value)}>
            <option value="">{t.common.all}</option>
            {(sites.data?.items ?? [])
              .filter((s) => s.is_synthetic)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {name(s.name)}
                </option>
              ))}
          </select>
        </label>
        <label className="field">
          {t.common.method}
          <select className="select" value={methodFilter} onChange={(e) => set("method", e.target.value)}>
            <option value="">{t.common.all}</option>
            <option value="statistical_threshold">{t.methods.statistical_threshold}</option>
            <option value="isolation_forest">{t.methods.isolation_forest}</option>
          </select>
        </label>
        <label className="field">
          {t.common.state}
          <select className="select" value={stateFilter} onChange={(e) => set("state", e.target.value)}>
            <option value="">{t.common.all}</option>
            {(["open", "in_review", "reviewed", "escalated"] as const).map((s) => (
              <option key={s} value={s}>
                {t.reviewState[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid-main-side" style={{ gridTemplateColumns: "minmax(280px, 1fr) minmax(0, 2.2fr)" }}>
        <Panel title={`${t.review.queue} (${list.length})`}>
          {flags.isLoading && <Loading />}
          {flags.error && <ErrorState error={flags.error} onRetry={() => flags.refetch()} />}
          {!flags.isLoading && !list.length && <EmptyState title={t.review.empty} />}
          <ul className="plain stack" style={{ gap: 2 }}>
            {list.map((x) => (
              <li key={x.id}>
                <button className="site-item" aria-pressed={x.id === flagId} onClick={() => set("flag", x.id)}>
                  <span>
                    {x.method.id === "isolation_forest" ? "◆" : "▲"} <span className="mono">{x.id}</span>
                  </span>
                  <span className="small">{t.reviewState[state(x)]}</span>
                  <span className="small muted">
                    {siteName(x.site_id)} · {t.methods[x.method.id]}
                  </span>
                  <span className="small num">{f.signed(x.feature.value)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
        {selected ? (
          <FlagDetail flag={selected} siteName={siteName(selected.site_id)} reviewState={state(selected)} />
        ) : (
          <EmptyState title={t.review.select} />
        )}
      </div>
    </div>
  );
}

function FlagDetail({
  flag,
  siteName,
  reviewState,
}: {
  flag: AnomalyFlag;
  siteName: string;
  reviewState: ReviewState;
}) {
  const t = useT();
  const f = useFormat();
  const session = useSession();
  const layers = useLayers(flag.site_id, null);
  const sites = useSites();
  const coords = flag.geometry.coordinates as [number, number];
  const series = useTimeSeries(flag.site_id, "los_displacement", coords);
  const events = useReviewStore((s) => s.events[flag.id] ?? NO_EVENTS);
  const add = useReviewStore((s) => s.add);
  const [note, setNote] = useState("");
  const [outcome, setOutcome] = useState("needs_field_check");
  const canWrite = session.data?.mode === "demo" || session.data?.permissions.includes("review.write");
  const now = () => new Date().toISOString();
  const site = sites.data?.items.find((s) => s.id === flag.site_id);

  return (
    <div className="stack">
      <Panel
        title={
          <>
            {flag.method.id === "isolation_forest" ? "◆" : "▲"} <span className="mono">{flag.id}</span> · {siteName}
          </>
        }
        right={
          <>
            <SyntheticChip synthetic={flag.is_synthetic} />
            <span className="chip">{t.reviewState[reviewState]}</span>
          </>
        }
      >
        <div className="grid-2">
          <div
            style={{
              position: "relative",
              height: 260,
              borderRadius: 6,
              overflow: "hidden",
              border: "1px solid var(--line)",
            }}
          >
            <MapView
              ariaLabel={t.review.location}
              sites={site ? [site] : []}
              selectedSiteId={flag.site_id}
              layers={layers.data ?? []}
              layerState={{
                "insar.velocity_change": { visible: true, opacity: 0.85 },
                "anomaly.flags": { visible: true, opacity: 1 },
                "aoi.boundary": { visible: true, opacity: 1 },
              }}
              focus={{ key: flag.id, center: coords, zoom: 13.6 }}
            />
          </div>
          <dl className="dl">
            <dt>{t.common.method}</dt>
            <dd>
              {t.methods[flag.method.id]} {flag.method.version}
            </dd>
            <dt>{t.review.feature}</dt>
            <dd>{t.review.featureName}</dd>
            <dt />
            <dd className="num">
              <strong>
                {f.signed(flag.feature.value)} {f.unit("mm/yr")}
              </strong>
            </dd>
            <dt>{t.site.windowA}</dt>
            <dd className="num small">
              {flag.window.a.from} → {flag.window.a.to}
            </dd>
            <dt>{t.site.windowB}</dt>
            <dd className="num small">
              {flag.window.b.from} → {flag.window.b.to}
            </dd>
            <dt>{t.review.score}</dt>
            <dd className="num">
              {f.num(flag.anomaly_score, 2)}{" "}
              <span className="small muted">· {t.review.calibration(flag.method.calibration_flag_rate)}</span>
            </dd>
            <dt>{t.review.location}</dt>
            <dd className="num small">
              {coords[1].toFixed(5)} N, {coords[0].toFixed(5)} E
            </dd>
            <dt>{t.layer.title["insar.coherence"]}</dt>
            <dd>
              <QualityMeter value={flag.quality.coherence_mean} max={1} threshold={0.35} />
            </dd>
            <dt>{t.common.validObs}</dt>
            <dd>
              <QualityMeter
                value={flag.quality.valid_observations}
                max={Math.max(31, flag.quality.required_observations)}
                threshold={flag.quality.required_observations}
              />
            </dd>
          </dl>
        </div>
      </Panel>
      <Panel title={t.review.history}>
        {series.isLoading && <Loading />}
        {series.data && (
          <TimeSeriesChart
            inputs={[{ label: flag.id, series: series.data }]}
            yName={t.charts.displacement}
            windows={flag.window}
          />
        )}
        <ProvenanceBlock p={flag.provenance} />
      </Panel>
      <Panel title={t.review.notes}>
        <div className="stack">
          {DATA_MODE === "demo" && <p className="small muted">{t.common.localOnly}</p>}
          <ol className="plain stack" style={{ gap: 6 }} aria-label={t.review.audit}>
            <li className="small">
              <span className="num muted">{flag.provenance.created_at.slice(0, 10)}</span> · {t.review.created}{" "}
              <span className="mono">{flag.provenance.processing_run_id}</span>
            </li>
            {events.map((e, i) => (
              <li key={i} className="small">
                <span className="num muted">{e.at.slice(0, 16).replace("T", " ")}</span> ·{" "}
                {e.kind === "decision"
                  ? `${t.review.markReviewed}: ${t.review.outcomes[e.outcome ?? ""] ?? e.outcome}`
                  : e.kind === "investigation"
                    ? t.review.requestInvestigation
                    : t.review.notes}
                {e.text && <> — {e.text}</>}
              </li>
            ))}
          </ol>
          <label className="field">
            {t.review.addNote}
            <textarea
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.review.notePlaceholder}
              disabled={!canWrite}
            />
          </label>
          <div className="row">
            <button
              className="btn"
              disabled={!canWrite || !note.trim()}
              onClick={() => {
                add(
                  flag.id,
                  { at: now(), kind: "note", text: note.trim() },
                  reviewState === "open" ? "in_review" : undefined,
                );
                setNote("");
              }}
            >
              {t.review.addNote}
            </button>
            <select
              className="select"
              style={{ width: "auto" }}
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              aria-label={t.review.outcome}
              disabled={!canWrite}
            >
              {Object.entries(t.review.outcomes).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <button
              className="btn btn-primary"
              disabled={!canWrite}
              onClick={() => {
                add(flag.id, { at: now(), kind: "decision", text: note.trim(), outcome }, "reviewed");
                setNote("");
              }}
            >
              {t.review.markReviewed}
            </button>
            <button
              className="btn"
              disabled={!canWrite}
              onClick={() => {
                add(flag.id, { at: now(), kind: "investigation", text: note.trim() }, "escalated");
                setNote("");
              }}
            >
              {t.review.requestInvestigation}
            </button>
          </div>
        </div>
      </Panel>
    </div>
  );
}
