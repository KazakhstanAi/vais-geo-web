/**
 * Captures documentation screenshots of every page and key interaction.
 * Usage: node scripts/screenshots.mjs [baseUrl] [outDir]
 * Default base URL: the staging deployment. All data shown is synthetic demo data.
 */
import { chromium, devices } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = process.argv[2] ?? "https://vais-geo-web-staging.matazixnet.workers.dev";
const OUT = process.argv[3] ?? "docs/screenshots";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];

async function ctx({ theme = "dark", locale = "en", device = null } = {}) {
  const c = await browser.newContext(
    device ? { ...device } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  );
  await c.addInitScript(
    ([t, l]) =>
      localStorage.setItem(
        "vais-geo-prefs",
        JSON.stringify({ state: { theme: t, locale: l, coordFormat: "decimal", basemap: "osm" }, version: 1 }),
      ),
    [theme, locale],
  );
  const page = await c.newPage();
  page.on("pageerror", (e) => errors.push(`${page.url()} ${e.message}`));
  return { c, page };
}

const SUMMER = `${new Date().getUTCFullYear()}-07-15`;
const settle = (page, ms = 4500) => page.waitForTimeout(ms);
const shot = async (page, name, full = false) => {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
  console.log("✓", name);
};

// ---------------------------------------------------------------- public + workspace pages (dark, EN)
{
  const { c, page } = await ctx();
  const pages = [
    ["01-landing", "/", true],
    ["02-research", "/research", true],
    ["03-overview", "/app/overview", true],
    ["04-explorer-all-objects", "/app/explorer", false],
    ["05-explorer-object-selected", "/app/explorer?site=demo-tsf-a", false],
    ["10-site-overview", "/app/sites/demo-tsf-a", true],
    ["11-site-deformation", "/app/sites/demo-tsf-a/deformation", true],
    ["12-site-optical", "/app/sites/demo-tsf-a/optical", true],
    ["13-site-quality", "/app/sites/demo-tsf-a/quality", true],
    ["14-site-anomalies", "/app/sites/demo-tsf-a/anomalies", true],
    ["15-site-provenance", "/app/sites/demo-tsf-a/provenance", true],
    ["16-site-reports", "/app/sites/demo-tsf-a/reports", true],
    ["17-site-outdated-demo-tsf-c", "/app/sites/demo-tsf-c", true],
    ["18-site-measurement-unavailable", "/app/sites/demo-quarry-e/deformation", true],
    ["19-real-site-varvara-registry-only", "/app/sites/varvara-tsf-1", true],
    ["20-real-site-altyntau-no-location", "/app/sites/altyntau", true],
    ["23-optical-analytics", `/app/optical?site=demo-tsf-a&t=${new Date().getUTCFullYear()}-07-15`, true],
    ["26-acquisitions", "/app/acquisitions", false],
    ["27-processing", "/app/processing", true],
    ["28-reports", "/app/reports", true],
    ["29-settings", "/app/settings", true],
    ["30-research-in-workspace", "/app/research", true],
  ];
  for (const [name, path, full] of pages) {
    await page.goto(BASE + path, { waitUntil: "load" });
    await settle(page);
    await shot(page, name, full);
  }

  // Explorer: extra layers (coherence + uncertainty + optical)
  await page.goto(
    `${BASE}/app/explorer?site=demo-tsf-a&t=${SUMMER}&layers=s2.truecolor,insar.coherence@70,aoi.boundary,anomaly.flags`,
    { waitUntil: "load" },
  );
  await settle(page);
  await page.getByRole("button", { name: /Layer information: Coherence/ }).click();
  await settle(page, 600);
  await shot(page, "06-explorer-layers-coherence-truecolor-provenance");

  // Explorer: pixel inspection (valid pixel on the dam, SE of centre)
  await page.goto(`${BASE}/app/explorer?site=demo-tsf-a`, { waitUntil: "load" });
  await settle(page);
  const box = await page.locator(".ex-map .maplibregl-canvas").first().boundingBox();
  await page.mouse.click(box.x + box.width * 0.72, box.y + box.height * 0.66);
  await settle(page, 1200);
  await shot(page, "07-explorer-pixel-inspection");
  // invalid pixel (pond) → explicit "no valid measurement"
  await page.mouse.click(box.x + box.width * 0.47, box.y + box.height * 0.44);
  await settle(page, 1200);
  await shot(page, "07b-explorer-inspection-no-valid-measurement");

  // Explorer: point time series in the expanded timeline
  await page.mouse.click(box.x + box.width * 0.72, box.y + box.height * 0.66);
  await settle(page, 1000);
  await page.getByRole("button", { name: "Show time series" }).click();
  await settle(page, 2500);
  await shot(page, "08-explorer-point-time-series");

  // Explorer: swipe comparison (velocity vs true colour)
  await page.goto(`${BASE}/app/explorer?site=demo-tsf-a&t=${SUMMER}&cmp=s2.truecolor`, { waitUntil: "load" });
  await settle(page, 6000);
  await shot(page, "09-explorer-compare-swipe");

  // Explorer: earlier date picked on the timeline (displacement layer)
  await page.goto(`${BASE}/app/explorer?site=demo-tsf-a&layers=insar.los_displacement@85,aoi.boundary,anomaly.flags`, {
    waitUntil: "load",
  });
  await settle(page);
  await page.getByRole("group", { name: "Timeline" }).getByRole("button").nth(18).click();
  await settle(page, 2500);
  await shot(page, "09b-explorer-timeline-date-displacement");

  // Deformation analytics with inspected points
  await page.goto(`${BASE}/app/deformation?site=demo-tsf-a&pts=67.2222,47.8483;67.2185,47.8505;67.2050,47.8590`, {
    waitUntil: "load",
  });
  await settle(page, 6000);
  await shot(page, "21-deformation-analytics-points", true);

  // Velocity change map close-up via review
  await page.goto(`${BASE}/app/review?flag=demo-tsf-a-F001`, { waitUntil: "load" });
  await settle(page);
  await shot(page, "24-anomaly-review-flag", true);
  await page
    .getByPlaceholder(/Observation, context/)
    .fill("Coherence acceptable; localised rate change near the embankment toe. Requesting drone survey.");
  await page.getByRole("button", { name: "Add note" }).click();
  await page.getByRole("button", { name: "Request investigation" }).click();
  await settle(page, 800);
  await page.getByRole("heading", { name: "Notes" }).scrollIntoViewIfNeeded();
  await shot(page, "25-anomaly-review-note-and-audit");
  await c.close();
}

// ---------------------------------------------------------------- light theme + Russian
{
  const { c, page } = await ctx({ theme: "light" });
  for (const [name, path, full] of [
    ["40-light-landing", "/", false],
    ["41-light-overview", "/app/overview", false],
    ["42-light-explorer", "/app/explorer?site=demo-tsf-a", false],
    ["43-light-review", "/app/review?flag=demo-tsf-a-F002", false],
  ]) {
    await page.goto(BASE + path, { waitUntil: "load" });
    await settle(page);
    await shot(page, name, full);
  }
  await c.close();
}
{
  const { c, page } = await ctx({ locale: "ru" });
  for (const [name, path] of [
    ["44-ru-landing", "/ru"],
    ["45-ru-overview", "/app/overview"],
    ["46-ru-explorer", "/app/explorer?site=demo-tsf-a"],
    ["47-ru-site-varvara", "/app/sites/varvara-tsf-1"],
  ]) {
    await page.goto(BASE + path, { waitUntil: "load" });
    await settle(page);
    await shot(page, name);
  }
  await c.close();
}

// ---------------------------------------------------------------- mobile
{
  const { c, page } = await ctx({ device: devices["Pixel 7"] });
  await page.goto(`${BASE}/app/overview`, { waitUntil: "load" });
  await settle(page);
  await shot(page, "50-mobile-overview");
  await page.getByRole("button", { name: "Menu" }).click();
  await settle(page, 500);
  await shot(page, "51-mobile-menu");
  await page.goto(`${BASE}/app/explorer?site=demo-tsf-a`, { waitUntil: "load" });
  await settle(page, 5500);
  await shot(page, "52-mobile-explorer");
  await page.goto(`${BASE}/`, { waitUntil: "load" });
  await settle(page);
  await shot(page, "53-mobile-landing");
  await c.close();
}

await browser.close();
console.log(errors.length ? `PAGE ERRORS:\n${errors.join("\n")}` : "no page errors");
