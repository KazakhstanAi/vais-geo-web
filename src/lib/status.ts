import type { MonitoringStatus, ProcessingState } from "../api/contracts";
import { ageInDays } from "./dates";

export interface StatusInputs {
  hasAnalysisAoi: boolean;
  validObservations: number;
  requiredObservations: number;
  latestProcessingState: ProcessingState | null;
  lastAcquisitionAt: string | null;
  outdatedAfterDays: number;
  assessmentAvailable: boolean;
  openFlags: number;
}

/**
 * Status derivation shared with the Engine contract (docs/API_INTEGRATION.md §4).
 * Order matters: lack of evidence is reported before any screening outcome,
 * so an object can never show "no anomaly detected" without sufficient valid data.
 */
export function deriveStatus(i: StatusInputs, now: Date = new Date()): MonitoringStatus {
  if (!i.hasAnalysisAoi || i.validObservations < i.requiredObservations) return "insufficient_data";
  if (
    i.latestProcessingState === "queued" ||
    i.latestProcessingState === "processing" ||
    i.latestProcessingState === "discovered"
  )
    return "processing_pending";
  const age = ageInDays(i.lastAcquisitionAt, now);
  if (age === null || age > i.outdatedAfterDays) return "data_outdated";
  if (!i.assessmentAvailable) return "measurement_unavailable";
  if (i.openFlags > 0) return "flagged_for_review";
  return "no_anomaly_detected";
}

/**
 * Client-side correction: time passes while data is cached. If the server said anything
 * other than an evidence-gap status but the data is now older than the threshold, show outdated.
 */
export function effectiveStatus(
  server: MonitoringStatus,
  lastAcquisitionAt: string | null,
  outdatedAfterDays: number,
  now: Date = new Date(),
): MonitoringStatus {
  if (server === "insufficient_data" || server === "processing_pending" || server === "measurement_unavailable")
    return server;
  const age = ageInDays(lastAcquisitionAt, now);
  if (age !== null && age > outdatedAfterDays) return "data_outdated";
  return server;
}

/** Sort order for overview tables: what needs attention first. */
export const STATUS_PRIORITY: Record<MonitoringStatus, number> = {
  flagged_for_review: 0,
  data_outdated: 1,
  measurement_unavailable: 2,
  processing_pending: 3,
  insufficient_data: 4,
  no_anomaly_detected: 5,
};
