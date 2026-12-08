import type { LocalizedText, ObjectType, SourceRef } from "../contracts";

/**
 * SYNTHETIC DEMONSTRATION OBJECTS.
 * Names and coordinates are fictional. They are placed in open steppe away from any
 * known facility and must never be presented as real measurements.
 */
export type Scenario = "flagged" | "clear" | "outdated" | "pending" | "unavailable";

export interface DemoSiteDef {
  id: string;
  name: LocalizedText;
  type: ObjectType;
  center: [number, number];
  seed: number;
  scenario: Scenario;
  /** days between "now" and the last Sentinel-1 acquisition */
  lastS1OffsetDays: number;
  bowl: { x: number; y: number; r: number; amp: number };
  hotspot: { x: number; y: number; amp: number } | null;
  pond: { x: number; y: number; rx: number; ry: number; rot: number; trend: number };
  facility: { rx: number; ry: number; rot: number };
}

export const DEMO_SITES: DemoSiteDef[] = [
  {
    id: "demo-tsf-a",
    name: { en: "Demo TSF A", ru: "Демо-хвостохранилище A" },
    type: "tailings_storage_facility",
    center: [67.214, 47.853],
    seed: 11,
    scenario: "flagged",
    lastS1OffsetDays: 5,
    bowl: { x: 350, y: -250, r: 520, amp: 14 },
    hotspot: { x: 620, y: -520, amp: 22 },
    pond: { x: -150, y: 120, rx: 650, ry: 420, rot: 20, trend: 0.1 },
    facility: { rx: 1300, ry: 950, rot: 20 },
  },
  {
    id: "demo-tsf-b",
    name: { en: "Demo TSF B", ru: "Демо-хвостохранилище B" },
    type: "tailings_storage_facility",
    center: [67.562, 47.701],
    seed: 23,
    scenario: "clear",
    lastS1OffsetDays: 9,
    bowl: { x: -200, y: 300, r: 600, amp: 5 },
    hotspot: null,
    pond: { x: 100, y: -80, rx: 560, ry: 380, rot: -15, trend: 0 },
    facility: { rx: 1150, ry: 850, rot: -15 },
  },
  {
    id: "demo-tsf-c",
    name: { en: "Demo TSF C", ru: "Демо-хвостохранилище C" },
    type: "tailings_storage_facility",
    center: [66.903, 47.604],
    seed: 37,
    scenario: "outdated",
    lastS1OffsetDays: 62,
    bowl: { x: 100, y: 100, r: 500, amp: 9 },
    hotspot: { x: -500, y: 400, amp: 12 },
    pond: { x: 0, y: 0, rx: 700, ry: 500, rot: 40, trend: -0.05 },
    facility: { rx: 1350, ry: 1000, rot: 40 },
  },
  {
    id: "demo-reservoir-d",
    name: { en: "Demo Reservoir D", ru: "Демо-водохранилище D" },
    type: "reservoir",
    center: [67.401, 48.052],
    seed: 41,
    scenario: "pending",
    lastS1OffsetDays: 2,
    bowl: { x: 0, y: -600, r: 450, amp: 4 },
    hotspot: null,
    pond: { x: 0, y: 150, rx: 1000, ry: 600, rot: 75, trend: -0.12 },
    facility: { rx: 1450, ry: 1050, rot: 75 },
  },
  {
    id: "demo-quarry-e",
    name: { en: "Demo Quarry E", ru: "Демо-карьер E" },
    type: "quarry",
    center: [66.702, 47.948],
    seed: 53,
    scenario: "unavailable",
    lastS1OffsetDays: 7,
    bowl: { x: 0, y: 0, r: 700, amp: 18 },
    hotspot: null,
    pond: { x: 200, y: 200, rx: 220, ry: 160, rot: 0, trend: 0 },
    facility: { rx: 1100, ry: 1100, rot: 0 },
  },
];

/**
 * REAL RESEARCH SITES — registry records only. No synthetic measurements are ever attached.
 * Location points come from public disclosures and are not surveyed boundaries.
 */
export interface RegistrySiteDef {
  id: string;
  group_id: string;
  name: LocalizedText;
  location: [number, number] | null;
  region: string | null;
  sources: SourceRef[];
}

const SOLIDCORE: SourceRef = {
  title: "Solidcore Resources, Integrated report 2024 — TSF disclosure (pp. 99–100)",
  url: "https://www.solidcore-resources.com/upload/ib/696602/Solidcore_integrated_report_2024_en.pdf",
};

export const REGISTRY_SITES: RegistrySiteDef[] = [
  {
    id: "altyntau",
    group_id: "altyntau",
    name: { en: "Altyntau", ru: "Алтынтау" },
    location: null,
    region: null,
    sources: [
      {
        title: "Government of Kazakhstan — Altyntau Kokshetau activity notice",
        url: "https://www.gov.kz/org/aqmola-upr/documents/details/981527?lang=ru",
      },
    ],
  },
  {
    id: "varvara-tsf-1",
    group_id: "varvara",
    name: { en: "Varvara TSF-1", ru: "Варвара, хвостохранилище-1" },
    location: [62.12305556, 52.95722222],
    region: "Kostanay",
    sources: [SOLIDCORE],
  },
  {
    id: "varvara-tsf-2",
    group_id: "varvara",
    name: { en: "Varvara TSF-2", ru: "Варвара, хвостохранилище-2" },
    location: [62.11611111, 52.93361111],
    region: "Kostanay",
    sources: [SOLIDCORE],
  },
];

export const EXTENT_HALF_M = 2500;
export const COHERENCE_THRESHOLD = 0.35;
export const REQUIRED_VALID_OBSERVATIONS = 15;
export const OUTDATED_AFTER_DAYS = 36;
