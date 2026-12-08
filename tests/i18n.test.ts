import { describe, expect, it } from "vitest";
import { en } from "../src/i18n/en";
import { kk } from "../src/i18n/kk";
import { ru } from "../src/i18n/ru";

function shape(o: unknown, prefix = ""): string[] {
  if (typeof o === "function") return [`${prefix}()`];
  if (Array.isArray(o)) return [`${prefix}[${o.length}]`, ...o.flatMap((v, i) => shape(v, `${prefix}[${i}]`))];
  if (o && typeof o === "object") return Object.entries(o).flatMap(([k, v]) => shape(v, prefix ? `${prefix}.${k}` : k));
  return [prefix];
}

function strings(o: unknown): string[] {
  if (typeof o === "string") return [o];
  if (typeof o === "function") {
    try {
      const out = (o as (...a: unknown[]) => unknown)(3, 10, "2026-01-01", 0);
      return typeof out === "string" ? [out] : [];
    } catch {
      return [];
    }
  }
  if (Array.isArray(o)) return o.flatMap(strings);
  if (o && typeof o === "object") return Object.values(o).flatMap(strings);
  return [];
}

// Wording that would overstate certainty (docs/DATA_VISUALIZATION_RULES.md#language).
const FORBIDDEN = [
  /\bsafe\b/i,
  /\bstable\b/i,
  /real[- ]time/i,
  /guarantee/i,
  /risk[- ]free/i,
  /predicts? (a )?failure/i,
  /probability of failure/i,
  /безопасен/i,
  /безопасно\b/i,
  /стабил(ен|ьно|ьный)/i,
  /в реальном времени/i,
  /гарантир/i,
  /вероятность (аварии|разрушения|отказа)/i,
];

describe("i18n", () => {
  it("Russian catalogue has exactly the English structure", () => {
    expect(shape(ru).filter((k) => k !== "locale")).toEqual(shape(en).filter((k) => k !== "locale"));
  });
  it("Kazakh scaffold is structurally complete (falls back to Russian)", () => {
    expect(shape(kk).filter((k) => k !== "locale")).toEqual(shape(en).filter((k) => k !== "locale"));
  });
  for (const [name, dict] of [
    ["en", en],
    ["ru", ru],
  ] as const) {
    it(`${name}: contains no overstated-certainty wording`, () => {
      const hits = strings(dict).filter((s) => FORBIDDEN.some((re) => re.test(s)));
      expect(hits).toEqual([]);
    });
  }
  it("uses Russian plural forms", () => {
    expect(ru.common.daysAgo(1)).toBe("1 день назад");
    expect(ru.common.daysAgo(3)).toBe("3 дня назад");
    expect(ru.common.daysAgo(5)).toBe("5 дней назад");
  });
});
