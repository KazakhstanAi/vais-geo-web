import { useMemo } from "react";
import { Link } from "react-router";
import { useT } from "../i18n";
import { cssGradient } from "../lib/colormaps";
import { renderSynthetic } from "../map/synthetic";

export default function Landing() {
  const t = useT();
  const preview = useMemo(() => renderSynthetic("synthetic://demo-tsf-a/insar.los_velocity?"), []);
  const hatch = useMemo(() => renderSynthetic("synthetic://demo-tsf-a/insar.valid_coverage?"), []);
  return (
    <>
      <section className="hero">
        <div>
          <div className="eyebrow">{t.landing.eyebrow}</div>
          <h1>{t.landing.title}</h1>
          <p className="lead">{t.landing.lead}</p>
          <div className="row">
            <Link className="btn btn-primary" to="/app/explorer?site=demo-tsf-a">
              {t.landing.ctaDemo}
            </Link>
            <a className="btn" href="#pilot">
              {t.landing.ctaPilot}
            </a>
          </div>
          <p className="small muted" style={{ marginTop: 12 }}>
            {t.landing.demoNote}
          </p>
        </div>
        <figure className="hero-figure" style={{ margin: 0 }}>
          <div style={{ position: "relative", aspectRatio: "1 / 1", background: "#2a2418" }}>
            {preview && (
              <img src={preview} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
            )}
            {hatch && (
              <img
                src={hatch}
                alt=""
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", imageRendering: "pixelated" }}
              />
            )}
            <span
              className="demo-badge"
              style={{ position: "absolute", top: 10, left: 10, background: "rgb(16 11 29 / .8)" }}
            >
              {t.common.demoBadge}
            </span>
          </div>
          <figcaption>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <span>{t.layer.title["insar.los_velocity"]} · Demo TSF A</span>
              <span>mm/yr</span>
            </div>
            <div style={{ height: 8, borderRadius: 2, background: cssGradient("vik"), margin: "6px 0 2px" }} />
            <div className="row small" style={{ justifyContent: "space-between" }}>
              <span>−30 · {t.layer.away}</span>
              <span>
                <span className="swatch hatch" /> {t.layer.nodata}
              </span>
              <span>{t.layer.toward} · +30</span>
            </div>
          </figcaption>
        </figure>
      </section>

      <section className="section" id="capabilities">
        <h2>{t.landing.capabilitiesTitle}</h2>
        <div className="cards">
          {t.landing.capabilities.map((c) => (
            <div key={c.title} className="card">
              <h3>{c.title}</h3>
              <p>{c.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2>{t.landing.howTitle}</h2>
        <ol className="steps">
          {t.landing.how.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </section>

      <section className="section" id="limits">
        <h2>{t.landing.notTitle}</h2>
        <ul className="bullets" style={{ maxWidth: "80ch" }}>
          {t.landing.not.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </section>

      <section className="section">
        <h2>{t.landing.useTitle}</h2>
        <div className="cards">
          {t.landing.uses.map((u) => (
            <div key={u.title} className="card">
              <span className="chip" style={{ justifySelf: "start" }}>
                {u.status}
              </span>
              <h3>{u.title}</h3>
              <p>{u.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2>{t.landing.researchTitle}</h2>
        <p style={{ maxWidth: "80ch" }}>{t.landing.researchText}</p>
        <p className="muted">{t.research.results}</p>
        <Link to="/research">{t.landing.researchLink} →</Link>
      </section>

      <section className="section" id="pilot">
        <h2>{t.landing.pilotTitle}</h2>
        <p style={{ maxWidth: "80ch" }}>{t.landing.pilotText}</p>
        <div>
          <a className="btn btn-primary" href="https://vaislabs.com/about">
            {t.landing.pilotContact}
          </a>
        </div>
      </section>
    </>
  );
}
