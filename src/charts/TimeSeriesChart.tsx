import type { AnalysisWindow, TimeSeries } from "../api/contracts";
import { DATA_MODE } from "../api/client";
import { useT } from "../i18n";
import { axisStyle, baseOption, EChart } from "./EChart";

export interface SeriesInput {
  label: string;
  color?: string;
  series: TimeSeries;
}

/**
 * Time series with: gaps at missing/invalid observations (line breaks, never interpolated),
 * ±1σ band, acquisition markers, optional analysis windows, DEMO watermark for synthetic data.
 */
export function TimeSeriesChart({
  inputs,
  yName,
  windows,
  className,
  showSigma = true,
}: {
  inputs: SeriesInput[];
  yName: string;
  windows?: { a: AnalysisWindow; b: AnalysisWindow } | null;
  className?: string;
  showSigma?: boolean;
}) {
  const t = useT();
  const synthetic = inputs.some((i) => i.series.is_synthetic) || DATA_MODE === "demo";
  const key = inputs
    .map((i) => `${i.label}:${i.series.points.length}:${i.series.points[0]?.t}:${i.series.spatial_support.type}`)
    .join("|");
  const label = `${yName}: ${inputs.map((i) => i.label).join(", ")}`;
  return (
    <EChart
      className={className}
      ariaLabel={label}
      deps={[key, windows?.a.from, t.locale]}
      build={(th) => {
        const series: unknown[] = [];
        inputs.forEach((inp, idx) => {
          const color = inp.color ?? (idx === 0 ? th.accent : th.geo);
          const pts = inp.series.points;
          const data = pts.map((p) => [p.t, p.valid ? p.value : null]);
          if (showSigma && pts.some((p) => p.sigma !== null)) {
            series.push(
              {
                type: "line",
                name: `${inp.label} −σ`,
                data: pts.map((p) => [p.t, p.valid && p.value !== null && p.sigma !== null ? p.value - p.sigma : null]),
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
                areaStyle: { color, opacity: 0.15 },
                symbol: "none",
                tooltip: { show: false },
                silent: true,
              },
            );
          }
          series.push({
            type: "line",
            name: inp.label,
            data,
            connectNulls: false,
            showSymbol: true,
            symbolSize: 4,
            itemStyle: { color },
            lineStyle: { width: 1.6, color },
            sampling: pts.length > 2000 ? "lttb" : undefined,
            markArea:
              idx === 0 && windows
                ? {
                    silent: true,
                    itemStyle: { color: th.muted, opacity: 0.08 },
                    label: { color: th.muted, fontSize: 11 },
                    data: [
                      [{ name: t.charts.windowA, xAxis: windows.a.from }, { xAxis: windows.a.to }],
                      [{ name: t.charts.windowB, xAxis: windows.b.from }, { xAxis: windows.b.to }],
                    ],
                  }
                : undefined,
          });
        });
        // acquisition markers incl. invalid ones (hollow) on a baseline
        const first = inputs[0]?.series.points ?? [];
        series.push({
          type: "scatter",
          name: t.charts.acquisitions,
          yAxisIndex: 1,
          data: first.map((p) => ({
            value: [p.t, 0],
            itemStyle: p.valid ? { color: th.muted } : { color: "transparent", borderColor: th.muted, borderWidth: 1 },
          })),
          symbol: "rect",
          symbolSize: [3, 8],
          tooltip: { show: false },
          silent: true,
        });
        return {
          ...baseOption(th, synthetic ? t.charts.demo : null),
          grid: { left: 52, right: 16, top: 16, bottom: 40 },
          legend:
            inputs.length > 1
              ? { top: 0, textStyle: { color: th.muted, fontSize: 11 }, data: inputs.map((i) => i.label) }
              : undefined,
          xAxis: { type: "time", ...axisStyle(th), splitLine: { show: false } },
          yAxis: [
            { type: "value", name: yName, nameLocation: "middle", nameGap: 38, scale: true, ...axisStyle(th) },
            { type: "value", show: false, min: 0, max: 20 },
          ],
          tooltip: {
            ...(baseOption(th, null).tooltip as object),
            valueFormatter: (v: unknown) =>
              v === null || v === undefined ? t.charts.gap : typeof v === "number" ? v.toFixed(1) : String(v),
          },
          series,
        };
      }}
    />
  );
}
