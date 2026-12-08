import { useSearchParams } from "react-router";
import { useJobs, useSites } from "../api/queries";
import { ErrorState, Loading, Panel, SyntheticChip } from "../components/data";
import { useLocalized, useT } from "../i18n";

export default function Processing() {
  const t = useT();
  const name = useLocalized();
  const [params, setParams] = useSearchParams();
  const site = params.get("site") ?? "";
  const sites = useSites();
  const jobs = useJobs(site || null);
  const siteName = (id: string) => name(sites.data?.items.find((s) => s.id === id)?.name ?? { en: id });
  return (
    <div className="page">
      <div className="page-head">
        <h1>{t.processingPage.title}</h1>
        <p className="lead">{t.processingPage.intro}</p>
      </div>
      <label className="field" style={{ maxWidth: 280 }}>
        {t.common.site}
        <select
          className="select"
          value={site}
          onChange={(e) => setParams(e.target.value ? { site: e.target.value } : {}, { replace: true })}
        >
          <option value="">{t.common.all}</option>
          {(sites.data?.items ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {name(s.name)}
            </option>
          ))}
        </select>
      </label>
      <Panel title={`${t.processingPage.title} (${jobs.data?.items.length ?? 0})`}>
        {jobs.isLoading && <Loading />}
        {jobs.error && <ErrorState error={jobs.error} onRetry={() => jobs.refetch()} />}
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t.processingPage.created} (UTC)</th>
                <th>{t.common.site}</th>
                <th>{t.processingPage.kind}</th>
                <th>{t.common.state}</th>
                <th className="num">{t.processingPage.inputs}</th>
                <th>{t.processingPage.processor}</th>
                <th>{t.processingPage.error}</th>
              </tr>
            </thead>
            <tbody>
              {(jobs.data?.items ?? []).map((j) => (
                <tr key={j.id}>
                  <td className="num">{j.created_at.slice(0, 16).replace("T", " ")}</td>
                  <td>
                    {siteName(j.site_id)} <SyntheticChip synthetic={j.is_synthetic} />
                  </td>
                  <td>{t.jobKind[j.kind]}</td>
                  <td className={j.state === "failed" ? "fresh-old" : undefined}>{t.jobState[j.state]}</td>
                  <td className="num">{j.inputs}</td>
                  <td className="mono">
                    {j.processor.name} {j.processor.version}
                  </td>
                  <td className="small">{j.error ? (t.exclusion[j.error.code] ?? j.error.code) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
