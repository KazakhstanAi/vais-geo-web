import type { LayerDescriptor } from "../api/contracts";
import { useFormat } from "../components/format";
import { useT } from "../i18n";
import { cssGradient } from "../lib/colormaps";

export function Legend({ layer }: { layer: LayerDescriptor }) {
  const t = useT();
  const f = useFormat();
  const lg = layer.legend;
  const title = t.layer.title[layer.kind];
  const period =
    layer.time.mode === "single"
      ? layer.time.start
      : layer.time.start
        ? `${layer.time.start} → ${layer.time.end}`
        : null;
  return (
    <div className="legend stack" style={{ gap: 4 }} data-testid={`legend-${layer.kind}`}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <strong>{title}</strong>
        {layer.unit && lg.type === "continuous" && <span className="muted">{f.unit(lg.unit)}</span>}
      </div>
      {lg.type === "continuous" && (
        <>
          <div
            className="ramp"
            style={{ background: cssGradient(lg.colormap) }}
            role="img"
            aria-label={`${lg.domain[0]} … ${lg.domain[1]} ${lg.unit}`}
          />
          <div className="ticks">
            <span>{f.signed(lg.domain[0], lg.domain[0] % 1 ? 1 : 0)}</span>
            {lg.diverging_center !== undefined && <span>0</span>}
            <span>{f.signed(lg.domain[1], lg.domain[1] % 1 ? 1 : 0)}</span>
          </div>
          {lg.sign_convention && (
            <div className="ticks">
              <span>← {t.layer.away}</span>
              <span>{t.layer.toward} →</span>
            </div>
          )}
          {lg.nodata && (
            <div className="small">
              <span className="swatch hatch" /> {t.layer.nodata}
            </div>
          )}
        </>
      )}
      {lg.type === "categorical" &&
        lg.classes.map((c) => (
          <div key={c.value} className="small">
            <span className="swatch" style={{ background: c.color }} /> {t.layer.classes[c.label_key] ?? c.label_key}
          </div>
        ))}
      {lg.type === "rgb" && <div className="small muted">RGB: {lg.bands.join(" · ")}</div>}
      {lg.type === "vector" && lg.style === "flags" && (
        <div className="small stack" style={{ gap: 2 }}>
          <span>▲ {t.layer.flagsLegend.statistical_threshold}</span>
          <span>◆ {t.layer.flagsLegend.isolation_forest}</span>
          <span>△ ◇ {t.layer.flagsLegend.reviewed}</span>
        </div>
      )}
      {lg.type === "vector" && lg.style === "aoi" && (
        <div className="small stack" style={{ gap: 2 }}>
          <span>━ {t.geometryRole.facility_boundary}</span>
          <span>┅ {t.geometryRole.analysis_aoi}</span>
          <span>┈ {t.geometryRole.reference_area}</span>
        </div>
      )}
      <div className="small muted num">
        {period && <span>{period} UTC</span>}
        {layer.time.reference_date && (
          <span>
            {" "}
            · {t.layer.reference} {layer.time.reference_date}
          </span>
        )}
        {layer.is_synthetic && (
          <span className="chip chip-synth" style={{ marginLeft: 6 }}>
            {t.common.synthetic}
          </span>
        )}
      </div>
    </div>
  );
}
