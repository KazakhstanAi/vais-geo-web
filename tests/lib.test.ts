import { describe, expect, it } from "vitest";
import { colorAt, lut } from "../src/lib/colormaps";
import { toCsv, exportName } from "../src/lib/csv";
import { formatCoord } from "../src/lib/geo";

describe("colormaps", () => {
  it("builds 256-entry LUTs and clamps out-of-range values", () => {
    expect(lut("vik")).toHaveLength(256);
    expect(colorAt("vik", -999, [-30, 30])).toEqual(lut("vik")[0]);
    expect(colorAt("vik", 999, [-30, 30])).toEqual(lut("vik")[255]);
  });
  it("diverging maps are light at zero", () => {
    const [r, g, b] = colorAt("vik", 0, [-30, 30]);
    expect((r + g + b) / 3).toBeGreaterThan(200);
  });
});

describe("csv", () => {
  it("writes metadata header, escapes values and keeps nulls empty", () => {
    const csv = toCsv({ synthetic: "true" }, ["a", "b"], [["x,y", null]]);
    expect(csv).toBe('# synthetic: true\na,b\n"x,y",\n');
  });
  it("prefixes synthetic exports", () => {
    expect(exportName("flags", true)).toBe("DEMO_flags.csv");
    expect(exportName("flags", false)).toBe("flags.csv");
  });
});

describe("coordinates", () => {
  it("formats decimal and DMS", () => {
    expect(formatCoord(62.12305556, 52.95722222, "decimal")).toContain("52.95722° N");
    expect(formatCoord(62.12305556, 52.95722222, "dms")).toContain("52°57′26.0″ N");
  });
});
