import { describe, expect, it } from "vitest";
import { MONITORING_STATUSES } from "../src/api/contracts";
import { deriveStatus, effectiveStatus, STATUS_PRIORITY, type StatusInputs } from "../src/lib/status";

const now = new Date("2026-12-08T00:00:00Z");
const base: StatusInputs = {
  hasAnalysisAoi: true,
  validObservations: 20,
  requiredObservations: 15,
  latestProcessingState: "processed",
  lastAcquisitionAt: "2026-12-01T01:00:00Z",
  outdatedAfterDays: 36,
  assessmentAvailable: true,
  openFlags: 0,
};

describe("deriveStatus", () => {
  it("reports no anomaly only with sufficient, fresh, assessed data", () => {
    expect(deriveStatus(base, now)).toBe("no_anomaly_detected");
  });
  it("never reports no anomaly when evidence is insufficient", () => {
    expect(deriveStatus({ ...base, validObservations: 3 }, now)).toBe("insufficient_data");
    expect(deriveStatus({ ...base, hasAnalysisAoi: false }, now)).toBe("insufficient_data");
  });
  it("evidence gaps take precedence over flags", () => {
    expect(deriveStatus({ ...base, openFlags: 2, validObservations: 1 }, now)).toBe("insufficient_data");
    expect(deriveStatus({ ...base, openFlags: 2, latestProcessingState: "queued" }, now)).toBe("processing_pending");
    expect(deriveStatus({ ...base, openFlags: 2, lastAcquisitionAt: "2026-09-01T00:00:00Z" }, now)).toBe(
      "data_outdated",
    );
    expect(deriveStatus({ ...base, openFlags: 2, assessmentAvailable: false }, now)).toBe("measurement_unavailable");
  });
  it("flags open findings", () => {
    expect(deriveStatus({ ...base, openFlags: 1 }, now)).toBe("flagged_for_review");
  });
  it("treats missing acquisition date as outdated, not as fresh", () => {
    expect(deriveStatus({ ...base, lastAcquisitionAt: null }, now)).toBe("data_outdated");
  });
});

describe("effectiveStatus", () => {
  it("downgrades cached screening results to outdated as time passes", () => {
    expect(effectiveStatus("no_anomaly_detected", "2026-10-01T00:00:00Z", 36, now)).toBe("data_outdated");
    expect(effectiveStatus("flagged_for_review", "2026-10-01T00:00:00Z", 36, now)).toBe("data_outdated");
  });
  it("keeps evidence-gap states", () => {
    expect(effectiveStatus("insufficient_data", null, 36, now)).toBe("insufficient_data");
  });
});

describe("status vocabulary", () => {
  it("has exactly six states and no 'safe'-like state", () => {
    expect(MONITORING_STATUSES).toHaveLength(6);
    expect(MONITORING_STATUSES.join(" ")).not.toMatch(/safe|stable|ok\b|normal/i);
    expect(Object.keys(STATUS_PRIORITY).sort()).toEqual([...MONITORING_STATUSES].sort());
  });
});
