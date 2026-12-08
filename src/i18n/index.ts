import { usePrefs } from "../state/prefs";
import { en, type Dict } from "./en";
import { kk } from "./kk";
import { ru } from "./ru";

export const DICTS: Record<"en" | "ru" | "kk", Dict> = { en, ru: ru, kk };
export type { Dict };

export function useT(): Dict {
  const locale = usePrefs((s) => s.locale);
  return DICTS[locale];
}

/** Pick the best localized name, falling back to English. */
export function useLocalized() {
  const locale = usePrefs((s) => s.locale);
  return (text: Partial<Record<"en" | "ru" | "kk", string>> & { en: string }) =>
    text[locale] ?? (locale === "kk" ? text.ru : undefined) ?? text.en;
}
