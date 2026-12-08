import { useMemo } from "react";
import type { Observation } from "../api/contracts";
import { useT } from "../i18n";
import { parseISO } from "../lib/dates";

/**
 * Acquisition timeline: one track per sensor, ticks per acquisition.
 * Filled = valid, hollow = invalid/excluded, red = failed. Gaps remain visible.
 */
export function Timeline({
  observations,
  selected,
  onSelect,
}: {
  observations: Observation[];
  selected: string | null;
  onSelect: (date: string) => void;
}) {
  const t = useT();
  const { min, span, months } = useMemo(() => {
    const ts = observations.map((o) => parseISO(o.acquired_at).getTime());
    const min = Math.min(...ts);
    const max = Math.max(...ts);
    const months: { label: string; pos: number }[] = [];
    if (ts.length) {
      const d = new Date(min);
      let m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
      while (m.getTime() < max) {
        months.push({ label: m.toISOString().slice(0, 7), pos: (m.getTime() - min) / Math.max(1, max - min) });
        m = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1));
      }
    }
    return { min, span: Math.max(1, max - min), months };
  }, [observations]);

  if (!observations.length) return null;
  const pos = (iso: string) => `${((parseISO(iso).getTime() - min) / span) * 100}%`;
  const tracks: ("S1" | "S2")[] = ["S1", "S2"];
  return (
    <div className="tl-tracks" role="group" aria-label={t.explorer.timeline}>
      {tracks.map((sensor) => {
        const obs = observations.filter((o) => o.sensor === sensor);
        if (!obs.length) return null;
        return (
          <div key={sensor} className="tl-track">
            <span className="tl-label">{sensor}</span>
            {obs.map((o) => {
              const d = o.acquired_at.slice(0, 10);
              const invalid =
                o.processing_state === "excluded" || (o.processing_state === "processed" && o.quality?.valid === false);
              const failed = o.processing_state === "failed";
              const pending = o.processing_state === "queued" || o.processing_state === "processing";
              const cls = `tl-tick${invalid || pending ? " invalid" : ""}${failed ? " failed" : ""}${selected === d ? " selected" : ""}`;
              const state = t.processing[o.processing_state];
              const extra =
                o.cloud_cover_pct != null
                  ? ` · ☁ ${o.cloud_cover_pct}%`
                  : o.quality?.coherence_mean != null
                    ? ` · γ ${o.quality.coherence_mean}`
                    : "";
              return (
                <button
                  key={o.id}
                  className={cls}
                  style={{ left: pos(o.acquired_at) }}
                  title={`${sensor} ${d} · ${state}${extra}`}
                  aria-label={`${sensor} ${d} ${state}`}
                  aria-pressed={selected === d}
                  onClick={() => onSelect(d)}
                />
              );
            })}
          </div>
        );
      })}
      <div className="tl-axis" aria-hidden>
        {months
          .filter((_, i) => months.length < 14 || i % 2 === 0)
          .map((m) => (
            <span key={m.label} style={{ left: `${m.pos * 100}%` }}>
              {m.label}
            </span>
          ))}
      </div>
    </div>
  );
}
