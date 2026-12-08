import { DATA_MODE } from "../api/client";
import type { Permission, Role } from "../api/contracts";
import { useSession } from "../api/queries";
import { RequirePermission } from "../components/Access";
import { Loading, Panel } from "../components/data";
import { useT } from "../i18n";
import { usePrefs } from "../state/prefs";

const MATRIX: Record<Role, Permission[]> = {
  public: ["sites.read_public"],
  researcher: ["sites.read_public", "sites.read_org", "data.export", "review.write"],
  analyst: ["sites.read_public", "sites.read_org", "data.export", "review.write"],
  org_admin: [
    "sites.read_public",
    "sites.read_org",
    "data.export",
    "review.write",
    "aoi.manage",
    "org.manage",
    "api_keys.manage",
  ],
  platform_admin: ["sites.read_public", "sites.read_org", "data.export", "aoi.manage", "org.manage", "api_keys.manage"],
};
const PERMS: Permission[] = [
  "sites.read_public",
  "sites.read_org",
  "data.export",
  "review.write",
  "aoi.manage",
  "org.manage",
  "api_keys.manage",
];

export default function Settings() {
  const t = useT();
  const p = usePrefs();
  const session = useSession();
  return (
    <div className="page">
      <div className="page-head">
        <h1>{t.settings.title}</h1>
      </div>
      <div className="grid-2">
        <Panel title={t.settings.preferences}>
          <div className="stack">
            <label className="field">
              {t.common.theme}
              <select className="select" value={p.theme} onChange={(e) => p.setTheme(e.target.value as typeof p.theme)}>
                <option value="system">{t.settings.themeSystem}</option>
                <option value="dark">{t.settings.themeDark}</option>
                <option value="light">{t.settings.themeLight}</option>
              </select>
            </label>
            <label className="field">
              {t.common.language}
              <select
                className="select"
                value={p.locale}
                onChange={(e) => p.setLocale(e.target.value as typeof p.locale)}
              >
                <option value="en">English</option>
                <option value="ru">Русский</option>
              </select>
            </label>
            <label className="field">
              {t.settings.coordFormat}
              <select
                className="select"
                value={p.coordFormat}
                onChange={(e) => p.setCoordFormat(e.target.value as typeof p.coordFormat)}
              >
                <option value="decimal">{t.settings.decimal}</option>
                <option value="dms">{t.settings.dms}</option>
              </select>
            </label>
            <label className="field">
              {t.explorer.basemap}
              <select
                className="select"
                value={p.basemap}
                onChange={(e) => p.setBasemap(e.target.value as typeof p.basemap)}
              >
                <option value="osm">{t.explorer.basemapOsm}</option>
                <option value="none">{t.explorer.basemapNone}</option>
              </select>
            </label>
          </div>
        </Panel>
        <Panel title={t.settings.yourAccess}>
          {session.isLoading && <Loading />}
          {session.data && (
            <dl className="dl">
              <dt>{t.settings.dataMode}</dt>
              <dd>{session.data.mode}</dd>
              <dt>{t.settings.role}</dt>
              <dd>{t.settings.roles[session.data.role]}</dd>
              <dt>{t.settings.organisation}</dt>
              <dd>{session.data.org?.name ?? "—"}</dd>
              <dt>{t.settings.permissions}</dt>
              <dd>
                <ul className="bullets small">
                  {session.data.permissions.map((x) => (
                    <li key={x}>{t.settings.permission[x]}</li>
                  ))}
                </ul>
              </dd>
            </dl>
          )}
        </Panel>
      </div>
      <Panel title={t.settings.access}>
        <p className="small muted" style={{ marginBottom: 10 }}>
          {t.settings.accessIntro}
        </p>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>{t.settings.permissions}</th>
                {(Object.keys(MATRIX) as Role[]).map((r) => (
                  <th key={r}>{t.settings.roles[r]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMS.map((perm) => (
                <tr key={perm}>
                  <td>{t.settings.permission[perm]}</td>
                  {(Object.keys(MATRIX) as Role[]).map((r) => (
                    <td key={r} aria-label={MATRIX[r].includes(perm) ? t.common.yes : t.common.no}>
                      {MATRIX[r].includes(perm) ? "✓" : ""}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="grid-2">
        <Panel title={t.settings.org}>
          <RequirePermission permission="org.manage">{null}</RequirePermission>
        </Panel>
        <Panel title={t.settings.aois}>
          <RequirePermission permission="aoi.manage">{null}</RequirePermission>
        </Panel>
        <Panel title={t.settings.notifications}>
          <RequirePermission permission="sites.read_org">{null}</RequirePermission>
        </Panel>
        <Panel title={t.settings.api}>
          <RequirePermission permission="api_keys.manage">{null}</RequirePermission>
        </Panel>
      </div>
      <Panel title={t.settings.about}>
        <dl className="dl small">
          <dt>Version</dt>
          <dd className="mono">{import.meta.env.VITE_APP_VERSION ?? "0.1.0-dev"}</dd>
          <dt>{t.settings.dataMode}</dt>
          <dd className="mono">{DATA_MODE}</dd>
          <dt>API</dt>
          <dd className="mono">/api/v1 (same origin)</dd>
          <dt>Tiles</dt>
          <dd className="mono">/tiles (same origin)</dd>
        </dl>
      </Panel>
    </div>
  );
}
