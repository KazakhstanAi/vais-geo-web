import { Link } from "react-router";
import { Limitations, Panel } from "../components/data";
import { REFERENCES } from "../content/references";
import { useT } from "../i18n";

export default function Research({ inApp }: { inApp?: boolean }) {
  const t = useT();
  const body = (
    <div className="prose">
      <p style={{ fontSize: inApp ? 14 : 16 }}>{t.research.lead}</p>
      <section className="stack">
        <h2>{t.research.questionTitle}</h2>
        <p>{t.research.question}</p>
      </section>
      <section className="stack">
        <h2>{t.research.experimentTitle}</h2>
        <p>{t.research.experiment}</p>
      </section>
      <section className="stack">
        <h2>{t.research.sitesTitle}</h2>
        <p>{t.research.sites}</p>
      </section>
      <section className="stack">
        <h2>{t.research.pipelineTitle}</h2>
        <ol>
          {t.research.pipeline.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </section>
      <section className="stack">
        <h2>{t.research.protocolTitle}</h2>
        <ul>
          {t.research.protocol.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </section>
      <section className="stack">
        <h2>{t.research.resultsTitle}</h2>
        <div className="state-box">
          <strong>{t.research.results}</strong>
        </div>
      </section>
      <section className="stack" data-testid="research-experimental">
        <h2>{t.research.experimentalTitle}</h2>
        <div className="research-banner">
          <span className="chip chip-research">{t.researchMode.chip}</span>
          <p>{t.research.experimental}</p>
          <Link className="btn btn-sm" to="/app/explorer?mode=research">
            {t.research.experimentalLink}
          </Link>
        </div>
      </section>
      <section className="stack">
        <h2>{t.research.datasetsTitle}</h2>
        <p className="muted">{t.research.datasets}</p>
      </section>
      <section className="stack">
        <h2>{t.research.limitationsTitle}</h2>
        <Limitations
          codes={[
            "los_only",
            "single_geometry",
            "relative_to_reference",
            "coherence_loss_wet_surface",
            "seasonal_snow",
            "atmospheric_delay",
            "no_ground_truth",
            "not_safety_assessment",
          ]}
        />
      </section>
      <section className="stack">
        <h2>{t.research.referencesTitle}</h2>
        <ol className="refs small">
          {REFERENCES.map((r) => (
            <li key={r.doi}>
              {r.citation}{" "}
              <a href={`https://doi.org/${r.doi}`} target="_blank" rel="noreferrer">
                doi:{r.doi}
              </a>
              <div className="muted">{t.locale === "en" ? r.relevance.en : r.relevance.ru}</div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
  return inApp ? (
    <div className="page">
      <div className="page-head">
        <h1>{t.research.title}</h1>
      </div>
      <Panel title={t.research.title}>{body}</Panel>
    </div>
  ) : (
    <div style={{ padding: "40px 0" }}>
      <h1 style={{ fontSize: 32, fontWeight: 400, letterSpacing: "-0.03em", marginBottom: 20 }}>{t.research.title}</h1>
      {body}
    </div>
  );
}
