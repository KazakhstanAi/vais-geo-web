import { useSearchParams } from "react-router";
import { useSites } from "../api/queries";
import { useLocalized, useT } from "../i18n";

/** Site selector bound to ?site=. Defaults to the first object with measurements. */
export function useSiteParam(onlyWithData = true) {
  const [params, setParams] = useSearchParams();
  const sites = useSites();
  const items = (sites.data?.items ?? []).filter(
    (s) => !onlyWithData || s.is_synthetic || s.freshness.last_acquisition_at,
  );
  const siteId = params.get("site") ?? items[0]?.id ?? null;
  const setSite = (id: string) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        n.set("site", id);
        return n;
      },
      { replace: true },
    );
  return { siteId, setSite, items, sites };
}

export function SitePicker({
  siteId,
  items,
  onChange,
}: {
  siteId: string | null;
  items: { id: string; name: { en: string } }[];
  onChange: (id: string) => void;
}) {
  const t = useT();
  const name = useLocalized();
  return (
    <label className="field" style={{ minWidth: 240 }}>
      {t.common.site}
      <select className="select" value={siteId ?? ""} onChange={(e) => onChange(e.target.value)}>
        {items.map((s) => (
          <option key={s.id} value={s.id}>
            {name(s.name)}
          </option>
        ))}
      </select>
    </label>
  );
}
