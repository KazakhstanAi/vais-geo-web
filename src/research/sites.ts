/**
 * Registry sites for which an experimental research snapshot can be opened in the Explorer.
 * Linking is informational only: it never changes the site's measurement status, geometry or
 * readiness gates (registry site id → research snapshot id).
 */
export const RESEARCH_SNAPSHOT_SITES: Record<string, { snapshotId: string; manifestSiteId: string }> = {
  altyntau: { snapshotId: "m11-0cd16ebeb4be2957", manifestSiteId: "altyntau-tsf" },
};
