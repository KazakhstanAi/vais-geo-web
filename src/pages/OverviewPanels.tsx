import { useMemo } from "react";
import { Link } from "react-router";
import { DATA_MODE } from "../api/client";
import type { Observation, SiteSummary } from "../api/contracts";
import { axisStyle, baseOption, EChart } from "../charts/EChart";
import { ChartFrame } from "../charts/TimeSeriesChart";
import { Freshness, Panel, QualityMeter, StatusBadge, SyntheticChip } from "../components/data";
import { useLocalized, useT } from "../i18n";
import { addDays, DAY_MS, parseISO, toISODate, utcMidnight } from "../lib/dates";

const WEEKS = 26;

function isUsable(o: Observation): boolean {
  return o.processing_state === "processed" && (o.sensor === "S2" || o.quality?.valid === true);
}

/** Monday-start week index relative to the first week shown. */
function weekBins(now: Date) {
  const today = utcMidnight(now);
  const dow = (today.getUTCDay() + 6) % 7;
  const thisMonday = addDays(today, -dow);
  const start = addDays(thisMonday, -7 * (WEEKS - 1));
  return { start, labels: Array.from({ length: WEEKS }, (_, i) => toISODate(addDays(start, 7 * i))) };
}

export function ActivityPanel({ observations, now = new Date() }: { observations: Observation[]; now?: Date }) {
  const t = useT();
  const data = useMemo(() => {
    const { start, labels } = weekBins(now);
    const empty = () => ({ usable: Array<number>(WEEKS).fill(0), not: Array<number>(WEEKS).fill(0) });
    const bins = { S1: empty(), S2: empty() };
    for (const o of observations) {
      const i = Math.floor((utcMidnight(parseISO(o.acquired_at)).getTime() - start.getTime()) / (7 * DAY_MS));
      if (i < 0 || i >= WEEKS) continue;
      bins[o.sensor][isUsable(o) ? "usable" : "not"][i]! += 1;
    }
    return { labels, bins };
  }, [observations, now]);

  const chart = (sensor: "S1" | "S2", title: string) => {
    const b = data.bins[sensor];
    const total = b.usable.reduce((a, v) => a + v, 0) + b.not.reduce((a, v) => a + v, 0);
    return (
      <ChartFrame
        title={title}
        sub={`${b.usable.reduce((a, v) => a + v, 0)} / ${total} ${t.overview.usable.toLowerCase()}`}
        table={
          <table className="data">
            <thead>
              <tr>
                <th>{t.common.date} (UTC)</th>
                <th className="num">{t.overview.usable}</th>
                <th className="num">{t.overview.notUsable}</th>
              </tr>
            </thead>
            <tbody>
              {data.labels.map((w, i) => (
                <tr key={w}>
                  <td className="num nowrap">{w}</td>
                  <td className="num">{b.usable[i]}</td>
                  <td className="num">{b.not[i]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      >
        <EChart
          className="chart-sm"
          ariaLabel={`${t.overview.activityTitle}: ${title}`}
          deps={[observations.length, t.locale, sensor]}
          build={(th) => ({
            ...baseOption(th, DATA_MODE === "demo" ? t.charts.demo : null),
            grid: { left: 36, right: 8, top: 28, bottom: 26 },
            legend: {
              top: 0,
              left: 0,
              icon: "roundRect",
              itemWidth: 10,
              itemHeight: 10,
              textStyle: { color: th.fg, fontSize: 12 },
            },
            tooltip: { ...(baseOption(th, null).tooltip as object), axisPointer: { type: "shadow" } },
            xAxis: {
              type: "category",
              data: data.labels,
              ...axisStyle(th),
              axisLabel: { color: th.muted, fontSize: 11, formatter: (v: string) => v.slice(5), interval: 3 },
              splitLine: { show: false },
            },
            yAxis: { type: "value", minInterval: 1, ...axisStyle(th) },
            series: [
              {
                type: "bar",
                name: t.overview.usable,
                stack: "a",
                data: b.usable,
                itemStyle: { color: th.accent, borderColor: th.surface, borderWidth: 1 },
                barCategoryGap: "30%",
              },
              {
                type: "bar",
                name: t.overview.notUsable,
                stack: "a",
                data: b.not,
                itemStyle: {
                  color: th.muted,
                  opacity: 0.55,
                  borderColor: th.surface,
                  borderWidth: 1,
                  borderRadius: [3, 3, 0, 0],
                },
              },
            ],
          })}
        />
      </ChartFrame>
    );
  };

  return (
    <Panel title={t.overview.activityTitle}>
      <p className="small muted" style={{ marginBottom: 12, maxWidth: "80ch" }}>
        {t.overview.activitySub}
      </p>
      <div className="grid-2">
        {chart("S1", t.overview.s1Title)}
        {chart("S2", t.overview.s2Title)}
      </div>
    </Panel>
  );
}

export function CoveragePanel({
  sites,
  observations,
  now = new Date(),
}: {
  sites: SiteSummary[];
  observations: Observation[];
  now?: Date;
}) {
  const t = useT();
  const name = useLocalized();
  const rows = useMemo(() => {
    const since = addDays(utcMidnight(now), -90).getTime();
    return sites.map((s) => {
      const obs = observations.filter((o) => o.site_id === s.id);
      const s1 = obs.filter((o) => o.sensor === "S1" && parseISO(o.acquired_at).getTime() >= since);
      const usableS1 = s1.filter(isUsable);
      const coh = usableS1.flatMap((o) => (o.quality?.coherence_mean != null ? [o.quality.coherence_mean] : []));
      const lastS2 = obs
        .filter((o) => o.sensor === "S2" && isUsable(o))
        .map((o) => o.acquired_at)
        .sort()
        .at(-1);
      return {
        s,
        s1Total: s1.length,
        s1Usable: usableS1.length,
        coh: coh.length ? coh.reduce((a, v) => a + v, 0) / coh.length : null,
        lastS2: lastS2 ?? null,
      };
    });
  }, [sites, observations, now]);

  return (
    <Panel title={t.overview.coverageTitle}>
      <p className="small muted" style={{ marginBottom: 10 }}>
        {t.overview.coverageSub}
      </p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>{t.common.site}</th>
              <th>{t.common.status}</th>
              <th>{t.overview.colUsableS1}</th>
              <th>{t.overview.colCoherence}</th>
              <th>{t.common.coverage}</th>
              <th>{t.overview.colLastS2}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ s, s1Total, s1Usable, coh, lastS2 }) => (
              <tr key={s.id}>
                <td>
                  <Link to={`/app/sites/${s.id}`}>{name(s.name)}</Link> <SyntheticChip synthetic={s.is_synthetic} />
                </td>
                <td>
                  <StatusBadge status={s.status} />
                </td>
                {s1Total === 0 ? (
                  <td colSpan={4} className="muted small">
                    {t.overview.notProcessed}
                  </td>
                ) : (
                  <>
                    <td style={{ minWidth: 130 }}>
                      <QualityMeter value={s1Usable} max={Math.max(1, s1Total)} />
                    </td>
                    <td style={{ minWidth: 130 }}>
                      <QualityMeter
                        value={coh === null ? null : Math.round(coh * 100) / 100}
                        max={1}
                        threshold={0.35}
                      />
                    </td>
                    <td style={{ minWidth: 120 }}>
                      <QualityMeter value={s.coverage_pct} max={100} />
                    </td>
                    <td className="nowrap">
                      <Freshness iso={lastS2} thresholdDays={30} />
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted" style={{ marginTop: 8 }}>
        {t.limitation.seasonal_snow}
      </p>
    </Panel>
  );
}
