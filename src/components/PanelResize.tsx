import type { KeyboardEvent, PointerEvent } from "react";
import { PANEL_LIMITS } from "../state/prefs";
import { clampPanel, usePrefs } from "../state/prefs";

/**
 * Vertical splitter for the Geo Explorer side panels.
 * Pointer drag or keyboard (←/→ by 16 px, Shift for 48 px, Home/End for limits).
 */
export function PanelResize({ side, label }: { side: "left" | "right"; label: string }) {
  const panels = usePrefs((s) => s.panels);
  const setPanels = usePrefs((s) => s.setPanels);
  const width = side === "left" ? panels.leftW : panels.rightW;
  const apply = (w: number) =>
    setPanels(side === "left" ? { leftW: clampPanel("left", w) } : { rightW: clampPanel("right", w) });

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const start = width;
    const move = (ev: globalThis.PointerEvent) =>
      apply(start + (side === "left" ? ev.clientX - startX : startX - ev.clientX));
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 48 : 16;
    const grow = side === "left" ? "ArrowRight" : "ArrowLeft";
    const shrink = side === "left" ? "ArrowLeft" : "ArrowRight";
    if (e.key === grow) apply(width + step);
    else if (e.key === shrink) apply(width - step);
    else if (e.key === "Home") apply(0);
    else if (e.key === "End") apply(10_000);
    else return;
    e.preventDefault();
  };
  return (
    <div
      className="resize-handle"
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      aria-valuemin={PANEL_LIMITS[side][0]}
      aria-valuemax={PANEL_LIMITS[side][1]}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
    />
  );
}
