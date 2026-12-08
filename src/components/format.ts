import { usePrefs } from "../state/prefs";

/** Locale-aware number formatting; dates are always shown as ISO dates in UTC. */
export function useFormat() {
  const locale = usePrefs((s) => s.locale);
  const loc = locale === "kk" ? "kk-KZ" : locale === "ru" ? "ru-RU" : "en-GB";
  return {
    num: (v: number | null | undefined, digits = 1) =>
      v === null || v === undefined || Number.isNaN(v)
        ? "—"
        : new Intl.NumberFormat(loc, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v),
    int: (v: number | null | undefined) => (v === null || v === undefined ? "—" : new Intl.NumberFormat(loc).format(v)),
    signed: (v: number | null | undefined, digits = 1) =>
      v === null || v === undefined
        ? "—"
        : new Intl.NumberFormat(loc, {
            minimumFractionDigits: digits,
            maximumFractionDigits: digits,
            signDisplay: "exceptZero",
          }).format(v),
    date: (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : "—"),
    dateTime: (iso: string | null | undefined) => (iso ? `${iso.slice(0, 10)} ${iso.slice(11, 16)}` : "—"),
    unit: (u: string | null | undefined) =>
      u === "mm/yr"
        ? locale === "en"
          ? "mm/yr"
          : "мм/год"
        : u === "mm"
          ? locale === "en"
            ? "mm"
            : "мм"
          : u === "km2"
            ? locale === "en"
              ? "km²"
              : "км²"
            : (u ?? ""),
  };
}
