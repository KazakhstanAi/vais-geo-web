import { AlertTriangle, CircleDashed, CircleDot, CircleSlash, Clock, History } from "lucide-react";
import type { ReactNode } from "react";
import type { LimitationCode, MonitoringStatus, Provenance, VerifiedField } from "../api/contracts";
import { useT } from "../i18n";
import { ageInDays } from "../lib/dates";
import { useFormat } from "./format";

const STATUS_ICON = {
  flagged_for_review: AlertTriangle,
  no_anomaly_detected: CircleDot,
  insufficient_data: CircleDashed,
  processing_pending: Clock,
  data_outdated: History,
  measurement_unavailable: CircleSlash,
} satisfies Record<MonitoringStatus, unknown>;

/** Status is always colour + icon + text. There is no "safe"/green state by design. */
export function StatusBadge({ status, large }: { status: MonitoringStatus; large?: boolean }) {
  const t = useT();
  const Icon = STATUS_ICON[status];
  return (
    <span className={`status status-${status}${large ? " status-lg" : ""}`} title={t.status.description[status]}>
      <Icon size={large ? 15 : 13} aria-hidden />
      {t.status.label[status]}
    </span>
  );
}

export function Freshness({ iso, thresholdDays, now }: { iso: string | null; thresholdDays?: number; now?: Date }) {
  const t = useT();
  const f = useFormat();
  const age = ageInDays(iso, now);
  if (age === null) return <span className="muted">—</span>;
  const old = thresholdDays !== undefined && age > thresholdDays;
  return (
    <span className={old ? "fresh-old" : undefined}>
      <span className="num">{f.date(iso)}</span>{" "}
      <span className="small muted">
        ({old && <History size={11} aria-hidden style={{ verticalAlign: "-1px", marginRight: 2 }} />}
        {t.common.daysAgo(age)})
      </span>
    </span>
  );
}

export function QualityMeter({
  value,
  max,
  threshold,
  label,
}: {
  value: number | null;
  max: number;
  threshold?: number;
  label?: string;
}) {
  const f = useFormat();
  if (value === null) return <span className="muted">—</span>;
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const below = threshold !== undefined && value < threshold;
  return (
    <span className="meter" role="img" aria-label={`${label ?? ""} ${value} / ${max}`}>
      <span className={`meter-bar${below ? " below" : ""}`}>
        <span style={{ width: `${pct}%` }} />
      </span>
      <span className="num small">
        {max === 100 ? `${f.int(value)} %` : max === 1 ? f.num(value, 2) : `${value}/${max}`}
      </span>
    </span>
  );
}

export function SyntheticChip({ synthetic }: { synthetic: boolean }) {
  const t = useT();
  if (!synthetic) return null;
  return <span className="chip chip-synth">{t.common.synthetic}</span>;
}

export function VerifiedValue<T extends string>({ field }: { field: VerifiedField<T> }) {
  const t = useT();
  if (field.value === null) return <span className="muted">{t.common.notVerified}</span>;
  return (
    <span>
      {field.value}{" "}
      {field.verification !== "verified" && (
        <span className="chip chip-warn">{t.verification[field.verification]}</span>
      )}
      {field.sources.map((s, i) =>
        s.url ? (
          <a
            key={i}
            href={s.url}
            target="_blank"
            rel="noreferrer"
            className="small"
            style={{ marginLeft: 6 }}
            title={s.title}
          >
            [{i + 1}]
          </a>
        ) : null,
      )}
    </span>
  );
}

export function ProvenanceBlock({ p, open }: { p: Provenance; open?: boolean }) {
  const t = useT();
  return (
    <details className="prov" open={open}>
      <summary>{t.common.provenance}</summary>
      <dl className="dl" style={{ marginTop: 6 }}>
        <dt>Run</dt>
        <dd className="mono">{p.processing_run_id}</dd>
        <dt>Processor</dt>
        <dd className="mono">
          {p.processor.name} {p.processor.version}
        </dd>
        {p.model && (
          <>
            <dt>Model</dt>
            <dd className="mono">
              {p.model.name} {p.model.version}
            </dd>
          </>
        )}
        <dt>{t.common.period}</dt>
        <dd className="num">
          {p.acquisitions.first} → {p.acquisitions.last} · n={p.acquisitions.count}
        </dd>
        <dt>Manifest</dt>
        <dd className="mono">{p.input_manifest_id}</dd>
        <dt>Config</dt>
        <dd className="mono" title={p.config_hash}>
          {p.config_hash.slice(0, 19)}…
        </dd>
        {p.reference_area_id && (
          <>
            <dt>{t.layer.reference}</dt>
            <dd className="mono">{p.reference_area_id}</dd>
          </>
        )}
      </dl>
    </details>
  );
}

export function Limitations({ codes }: { codes: LimitationCode[] }) {
  const t = useT();
  return (
    <div className="limitations">
      <ul className="bullets small">
        {codes.map((c) => (
          <li key={c}>{t.limitation[c]}</li>
        ))}
      </ul>
    </div>
  );
}

export function Loading({ lines = 3 }: { lines?: number }) {
  const t = useT();
  return (
    <div className="stack" aria-busy="true" aria-label={t.common.loading}>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="skeleton" style={{ width: `${90 - i * 15}%` }} />
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const t = useT();
  const status = (error as { status?: number })?.status;
  return (
    <div className="state-box" role="alert">
      <strong>{status === 404 ? t.common.noAccess : t.common.error}</strong>
      {status !== 404 && error instanceof Error && <span className="small mono">{error.message}</span>}
      {onRetry && status !== 404 && (
        <button className="btn btn-sm" onClick={onRetry}>
          {t.common.retry}
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="state-box">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function Panel({
  title,
  right,
  children,
  className,
}: {
  title: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className ?? ""}`}>
      <header>
        <h2>{title}</h2>
        {right && <div className="right">{right}</div>}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  );
}
