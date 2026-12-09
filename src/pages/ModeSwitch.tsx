import { useSearchParams } from "react-router";
import { useT } from "../i18n";

export type ExplorerMode = "demo" | "research";

/**
 * Switches the Explorer between the synthetic demonstration workspace and the experimental
 * research products. The two modes share no layers, sites or state: switching clears every
 * mode-specific URL parameter.
 */
const DEMO_PARAMS = ["site", "t", "pt", "cmp", "layers"];
const RESEARCH_PARAMS = ["rl", "th"];

export function ModeSwitch({ mode }: { mode: ExplorerMode }) {
  const t = useT();
  const [, setParams] = useSearchParams();
  const go = (next: ExplorerMode) => {
    if (next === mode) return;
    setParams(
      (prev) => {
        const n = new URLSearchParams(prev);
        for (const k of [...DEMO_PARAMS, ...RESEARCH_PARAMS]) n.delete(k);
        if (next === "research") n.set("mode", "research");
        else n.delete("mode");
        return n;
      },
      { replace: false },
    );
  };
  return (
    <div className="mode-switch" role="group" aria-label={t.researchMode.modeLabel}>
      <span className="small muted">{t.researchMode.modeLabel}</span>
      <div className="seg">
        <button type="button" aria-pressed={mode === "demo"} onClick={() => go("demo")}>
          {t.researchMode.modeDemo}
        </button>
        <button type="button" aria-pressed={mode === "research"} onClick={() => go("research")}>
          {t.researchMode.modeResearch}
        </button>
      </div>
    </div>
  );
}
