import { BarChart, HeatmapChart, LineChart, ScatterChart } from "echarts/charts";
import {
  CalendarComponent,
  DataZoomComponent,
  GraphicComponent,
  GridComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TooltipComponent,
  VisualMapComponent,
} from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { useEffect, useRef } from "react";
import { resolvedTheme, usePrefs } from "../state/prefs";

echarts.use([
  LineChart,
  BarChart,
  ScatterChart,
  HeatmapChart,
  GridComponent,
  TooltipComponent,
  DataZoomComponent,
  MarkAreaComponent,
  MarkLineComponent,
  LegendComponent,
  GraphicComponent,
  CalendarComponent,
  VisualMapComponent,
  CanvasRenderer,
]);

export type EOption = echarts.EChartsCoreOption;

export interface ChartTheme {
  fg: string;
  muted: string;
  line: string;
  surface: string;
  accent: string;
  geo: string;
  flag: string;
}

export function chartTheme(): ChartTheme {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string) => s.getPropertyValue(n).trim();
  return {
    fg: v("--fg"),
    muted: v("--muted"),
    line: v("--line"),
    surface: v("--surface"),
    accent: v("--accent"),
    geo: v("--geo-text"),
    flag: v("--st-flag"),
  };
}

/** Shared axis/tooltip styling plus an optional diagonal DEMO watermark. */
export function baseOption(th: ChartTheme, demo: string | null): EOption {
  return {
    animation: false,
    textStyle: { fontFamily: "Golos Text Variable, sans-serif", color: th.fg },
    grid: { left: 52, right: 16, top: 20, bottom: 32 },
    tooltip: {
      trigger: "axis",
      backgroundColor: th.surface,
      borderColor: th.line,
      textStyle: { color: th.fg, fontSize: 12 },
    },
    graphic: demo
      ? [
          {
            type: "text",
            left: "center",
            top: "middle",
            rotation: Math.PI / 12,
            silent: true,
            style: { text: demo, fontSize: 44, fontWeight: 700, fill: th.muted, opacity: 0.12 },
          },
        ]
      : [],
  };
}

export function axisStyle(th: ChartTheme) {
  return {
    axisLine: { lineStyle: { color: th.line } },
    axisLabel: { color: th.muted, fontSize: 11 },
    splitLine: { lineStyle: { color: th.line, opacity: 0.5 } },
    nameTextStyle: { color: th.muted, fontSize: 11 },
  };
}

export function EChart({
  build,
  deps,
  className,
  ariaLabel,
  onClick,
}: {
  build: (th: ChartTheme) => EOption;
  deps: unknown[];
  className?: string;
  ariaLabel: string;
  onClick?: (params: { dataIndex: number; seriesIndex: number; value: unknown }) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const theme = resolvedTheme(usePrefs((s) => s.theme));
  const clickRef = useRef(onClick);
  clickRef.current = onClick;

  useEffect(() => {
    if (!el.current) return;
    const c = echarts.init(el.current, undefined, { renderer: "canvas" });
    chart.current = c;
    c.on("click", (p) => clickRef.current?.(p as never));
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => c.resize()) : null;
    ro?.observe(el.current);
    return () => {
      ro?.disconnect();
      c.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    // wait one frame so CSS variables for the new theme are applied
    const id = requestAnimationFrame(() => chart.current?.setOption(build(chartTheme()), { notMerge: true }));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, ...deps]);

  return <div ref={el} className={`chart ${className ?? ""}`} role="img" aria-label={ariaLabel} />;
}
