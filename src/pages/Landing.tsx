import { useMemo } from "react";
import { Link } from "react-router";
import { useT } from "../i18n";
import { cssGradient } from "../lib/colormaps";
import { renderSynthetic } from "../map/synthetic";

/**
 * Public landing. The hero is an authentic Sentinel-2 L2A image (Copernicus licence, see
 * public/images/PROVENANCE.json). Synthetic products are shown separately and labelled DEMO.
 */
export default function Landing() {
  const t = useT();
  const velocity = useMemo(() => renderSynthetic("synthetic://demo-tsf-a/insar.los_velocity?"), []);
  const hatch = useMemo(() => renderSynthetic("synthetic://demo-tsf-a/insar.valid_coverage?"), []);
  const coherence = useMemo(() => renderSynthetic("synthetic://demo-tsf-a/insar.coherence?"), []);
  return (
    <>
      <section className="hero">
        <div>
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
        <figure className="hero-sat">
          <div className="img-wrap">
            <img
              src="/images/s2-ekibastuz-20250704.webp"
              width={1600}
              height={1000}
              alt={t.landing.heroAlt}
              fetchPriority="high"
              decoding="async"
            />
            <span className="scale">{t.landing.heroScale}</span>
          </div>
          <figcaption>
            {t.landing.heroCaption} {t.landing.attribution}
          </figcaption>
        </figure>
      </section>

      <section className="section" id="capabilities">
        <h2>{t.landing.capabilitiesTitle}</h2>
        <div className="cap-list">
          {t.landing.capabilities.map((c) => (
            <div key={c.title}>
              <h3>{c.title}</h3>
              <p>{c.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2>{t.landing.stripTitle}</h2>
        <p className="muted" style={{ maxWidth: "72ch" }}>
          {t.landing.stripIntro}
        </p>
        <div className="product-strip">
          <figure>
            <div className="frame">
              <img
                src="/images/s2-ekibastuz-20250704-detail.webp"
                width={720}
                height={540}
                alt={t.landing.stripRealCap}
                loading="lazy"
                decoding="async"
              />
            </div>
            <figcaption>
              <strong>{t.landing.stripReal}</strong>
              <span>
                {t.landing.stripRealCap} {t.landing.attribution}
              </span>
            </figcaption>
          </figure>
          <figure>
            <div className="frame" style={{ background: "#2a2418" }}>
              {velocity && <img src={velocity} alt="" />}
              {hatch && <img src={hatch} alt="" style={{ imageRendering: "pixelated" }} />}
              <span
                className="demo-badge"
                style={{ position: "absolute", top: 10, left: 10, background: "rgb(16 11 29 / .82)" }}
              >
                {t.common.demoBadge}
              </span>
            </div>
            <figcaption>
              <strong>{t.landing.stripVel}</strong>
              <span
                style={{
                  display: "block",
                  height: 6,
                  borderRadius: 2,
                  background: cssGradient("vik"),
                  margin: "2px 0",
                }}
                aria-hidden
              />
              <span className="row" style={{ justifyContent: "space-between" }}>
                <span>−30 {t.layer.away}</span>
                <span>+30 {t.layer.toward}</span>
              </span>
              <span>{t.landing.stripVelCap}</span>
            </figcaption>
          </figure>
          <figure>
            <div className="frame">
              {coherence && <img src={coherence} alt="" />}
              <span
                className="demo-badge"
                style={{ position: "absolute", top: 10, left: 10, background: "rgb(16 11 29 / .82)" }}
              >
                {t.common.demoBadge}
              </span>
            </div>
            <figcaption>
              <strong>{t.landing.stripCoh}</strong>
              <span
                style={{
                  display: "block",
                  height: 6,
                  borderRadius: 2,
                  background: cssGradient("batlow"),
                  margin: "2px 0",
                }}
                aria-hidden
              />
              <span className="row" style={{ justifyContent: "space-between" }}>
                <span>0</span>
                <span>1</span>
              </span>
              <span>{t.landing.stripCohCap}</span>
            </figcaption>
          </figure>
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
        <ul className="bullets" style={{ maxWidth: "72ch", fontSize: 15 }}>
          {t.landing.not.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </section>

      <section className="section">
        <h2>{t.landing.useTitle}</h2>
        <div className="cap-list">
          {t.landing.uses.map((u) => (
            <div key={u.title}>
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
        <p style={{ maxWidth: "72ch" }}>{t.landing.researchText}</p>
        <p className="muted" style={{ maxWidth: "72ch" }}>
          {t.research.results}
        </p>
        <Link to="/research">{t.landing.researchLink}</Link>
      </section>

      <section className="section" id="pilot">
        <h2>{t.landing.pilotTitle}</h2>
        <p style={{ maxWidth: "72ch" }}>{t.landing.pilotText}</p>
        <div>
          <a className="btn btn-primary" href="https://vaislabs.com/about">
            {t.landing.pilotContact}
          </a>
        </div>
      </section>
    </>
  );
}
