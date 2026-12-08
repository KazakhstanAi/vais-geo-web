import type { Dict } from "./en";
import { ru } from "./ru";

/**
 * Kazakh catalogue scaffold. Untranslated keys fall back to Russian.
 * Not exposed in the language switcher until a reviewed translation exists (?lang=kk for preview).
 */
export const kk: Dict = {
  ...ru,
  locale: "kk",
  nav: {
    ...ru.nav,
    overview: "Шолу",
    settings: "Баптаулар",
    reports: "Есептер",
  },
};
