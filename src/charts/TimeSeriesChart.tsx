import { useState, type ReactNode } from "react";
import { DATA_MODE } from "../api/client";
import type { AnalysisWindow, TimeSeries } from "../api/contracts";
import { useFormat } from "../components/format";
import { useT } from "../i18n";
import { axisStyle, baseOption, EChart } from "./EChart";

export interface SeriesInput {
  label: string;
  color?: string;
  series: TimeSeries;
}

/** Chart / table toggle: every chart has an accessible table view of the same numbers. */
export function ChartFrame({
  title,
  sub,
  table,
  children,
}: {
  title?: ReactNode;
  sub?: ReactNode;
  table: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <div className="chart-frame">
      <div className="chart-frame-head">
        <div>
          {title && <strong>{title}</strong>}
          {sub && <div className="sub">{sub}</div>}
        </div>
        <div className="seg" role="group" aria-label={t.charts.view}>
          <button aria-pressed={view === "chart"} onClick={() => setView("chart")}>
            {t.charts.chart}
          </button>
          <button aria-pressed={view === "table"} onClick={() => setView("table")}>
            {t.charts.table}
          </button>
        </div>
      </div>
      {view === "chart" ? children : <div className="chart-table">{table}</div>}
    </div>
  );
}

function SeriesTable({ inputs }: { inputs: SeriesInput[] }) {
  const t = useT();
  const f = useFormat();
  const dates = [...new Set(inputs.flatMap((i) => i.series.points.map((p) => p.t)))].sort();
  return (
    <table className="data">
      <thead>
        <tr>
          <th>{t.common.date} (UTC)</th>
          {inputs.map((i) => (
            <th key={i.label} className="num">
              {i.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {dates.map((d) => (
          <tr key={d}>
            <td className="num nowrap">{d}</td>
            {inputs.map((i) => {
              const p = i.series.points.find((x) => x.t === d);
              return (
                <td key={i.label} className="num">
                  {!p || !p.valid || p.value === null ? (
                    <span className="muted">{t.charts.gap}</span>
                  ) : (
                    <>
                      {f.num(p.value, i.series.unit === "mm" ? 1 : 3)}
                      {p.sigma !== null && <span className="muted"> ± {f.num(p.sigma, 1)}</span>}
                    </>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Time series: 2 px lines, ringed markers, crosshair tooltip, gaps at missing/invalid observations
 * (never interpolated), ±1σ band, zero/reference line for displacement, analysis windows,
 * acquisition rug (hollow = not usable) and a DEMO watermark for synthetic data.
 */
export function TimeSeriesChart({
  inputs,
  yName,
  windows,
  className,
  showSigma = true,
  title,
  sub,
}: {
  inputs: SeriesInput[];
  yName: string;
  windows?: { a: AnalysisWindow; b: AnalysisWindow } | null;
  className?: string;
  showSigma?: boolean;
  title?: ReactNode;
  sub?: ReactNode;
}) {
  const t = useT();
  const synthetic = inputs.some((i) => i.series.is_synthetic) || DATA_MODE === "demo";
  const key = inputs
    .map((i) => `${i.label}:${i.series.points.length}:${i.series.points[0]?.t}:${i.series.spatial_support.type}`)
    .join("|");
  const label = `${yName}: ${inputs.map((i) => i.label).join(", ")}`;
  const isDisplacement = inputs[0]?.series.kind === "los_displacement";
  return (
    <ChartFrame title={title} sub={sub} table={<SeriesTable inputs={inputs} />}>
      <EChart
        className={className}
        ariaLabel={label}
        deps={[key, windows?.a.from, t.locale]}
        build={(th) => {
          const series: unknown[] = [];
          inputs.forEach((inp, idx) => {
            const color = inp.color ?? (idx === 0 ? th.accent : th.geo);
            const pts = inp.series.points;
            if (showSigma && pts.some((p) => p.sigma !== null)) {
              series.push(
                {
                  type: "line",
                  name: `${inp.label} −σ`,
                  data: pts.map((p) => [
                    p.t,
                    p.valid && p.value !== null && p.sigma !== null ? p.value - p.sigma : null,
                  ]),
                  stack: `band${idx}`,
                  lineStyle: { opacity: 0 },
                  symbol: "none",
                  tooltip: { show: false },
                  silent: true,
                },
                {
                  type: "line",
                  name: `${inp.label} ${t.charts.sigma}`,
                  data: pts.map((p) => [p.t, p.valid && p.sigma !== null && p.value !== null ? 2 * p.sigma : null]),
                  stack: `band${idx}`,
                  lineStyle: { opacity: 0 },
                  areaStyle: { color, opacity: 0.14 },
                  symbol: "none",
                  tooltip: { show: false },
                  silent: true,
                },
              );
            }
            series.push({
              type: "line",
              name: inp.label,
              data: pts.map((p) => [p.t, p.valid ? p.value : null]),
              connectNulls: false,
              showSymbol: pts.length <= 120,
              symbol: "circle",
              symbolSize: 7,
              itemStyle: { color, borderColor: th.surface, borderWidth: 2 },
              lineStyle: { width: 2, color, cap: "round", join: "round" },
              emphasis: { focus: "series" },
              sampling: pts.length > 2000 ? "lttb" : undefined,
              markLine:
                idx === 0 && isDisplacement
                  ? {
                      silent: true,
                      symbol: "none",
                      lineStyle: { color: th.muted, width: 1, type: "solid", opacity: 0.8 },
                      label: { show: false },
                      data: [{ yAxis: 0 }],
                    }
                  : undefined,
              markArea:
                idx === 0 && windows
                  ? {
                      silent: true,
                      itemStyle: { color: th.muted, opacity: 0.07 },
                      label: { color: th.muted, fontSize: 11, position: "insideTop" },
                      data: [
                        [{ name: t.charts.windowA, xAxis: windows.a.from }, { xAxis: windows.a.to }],
                        [{ name: t.charts.windowB, xAxis: windows.b.from }, { xAxis: windows.b.to }],
                      ],
                    }
                  : undefined,
            });
          });
          const first = inputs[0]?.series.points ?? [];
          series.push({
            type: "scatter",
            name: t.charts.acquisitions,
            yAxisIndex: 1,
            data: first.map((p) => ({
              value: [p.t, 0],
              itemStyle: p.valid
                ? { color: th.muted }
                : { color: "transparent", borderColor: th.muted, borderWidth: 1 },
            })),
            symbol: "rect",
            symbolSize: [3, 9],
            tooltip: { show: false },
            silent: true,
          });
          return {
            ...baseOption(th, synthetic ? t.charts.demo : null),
            grid: { left: 56, right: 18, top: inputs.length > 1 ? 30 : 14, bottom: 42 },
            legend:
              inputs.length > 1
                ? {
                    top: 0,
                    left: 0,
                    icon: "roundRect",
                    itemWidth: 12,
                    itemHeight: 3,
                    textStyle: { color: th.fg, fontSize: 12 },
                    data: inputs.map((i) => i.label),
                  }
                : undefined,
            xAxis: { type: "time", ...axisStyle(th), splitLine: { show: false } },
            yAxis: [
              { type: "value", name: yName, nameLocation: "middle", nameGap: 42, scale: true, ...axisStyle(th) },
              { type: "value", show: false, min: 0, max: 20 },
            ],
            tooltip: {
              ...(baseOption(th, null).tooltip as object),
              axisPointer: { type: "line", lineStyle: { color: th.muted, width: 1 } },
              valueFormatter: (v: unknown) =>
                v === null || v === undefined
                  ? t.charts.gap
                  : typeof v === "number"
                    ? v.toFixed(isDisplacement ? 1 : 3)
                    : String(v),
            },
            series,
          };
        }}
      />
    </ChartFrame>
  );
}
