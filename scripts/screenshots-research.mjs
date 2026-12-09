/**
 * Screenshots of the Experimental Research mode (v0.2-alpha), with the OSM basemap.
 * Usage: node scripts/screenshots-research.mjs [baseUrl] [outDir]
 * The layers shown are the real M1.1 research products (experimental, under review).
 */
import { chromium, devices } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = process.argv[2] ?? "https://vais-geo-web-staging.matazixnet.workers.dev";
const OUT = process.argv[3] ?? "docs/screenshots/v0.2-research";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];

async function ctx({ theme = "dark", locale = "en", device = null, panels = null } = {}) {
  const c = await browser.newContext(
    device ? { ...device } : { viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 },
  );
  await c.addInitScript(
    ([t, l, p]) =>
      localStorage.setItem(
        "vais-geo-prefs",
        JSON.stringify({
          state: { theme: t, locale: l, coordFormat: "decimal", basemap: "osm", ...(p ? { panels: p } : {}) },
          version: 1,
        }),
      ),
    [theme, locale, panels],
  );
  const page = await c.newPage();
  page.on("pageerror", (e) => errors.push(`${page.url()} ${e.message}`));
  return { c, page };
}

const settle = (page, ms = 4500) => page.waitForTimeout(ms);
const shot = async (page, name, opts = {}) => {
  await page.screenshot({ path: `${OUT}/${name}.png`, ...opts });
  console.log("✓", name);
};
const ready = (page) => page.getByTestId("research-threshold-count").waitFor({ timeout: 30_000 });
async function clickMap(page, fx = 0.55, fy = 0.4) {
  const box = await page.locator(".ex-map .maplibregl-canvas").first().boundingBox();
  await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
  await page.waitForTimeout(600);
}

const R = "/app/explorer?mode=research";
const PANELS = { leftW: 300, rightW: 380, leftCollapsed: false, rightCollapsed: false };

// 1–6: desktop, dark, EN
{
  const { c, page } = await ctx({ panels: PANELS });
  await page.goto(BASE + R);
  await ready(page);
  await settle(page);
  await shot(page, "01-research-default-coherence-roi");

  await page.goto(BASE + `${R}&rl=s2_rgb,roi,threshold@85&th=0.6`);
  await ready(page);
  await settle(page);
  await shot(page, "02-research-threshold-0.6-over-s2");

  await page.goto(BASE + `${R}&rl=phase,roi,registration_points`);
  await ready(page);
  await settle(page);
  await clickMap(page, 0.5, 0.45);
  await shot(page, "03-research-wrapped-phase-point-values");

  await page.goto(BASE + `${R}&rl=s2_rgb,roi,optical_clear,reference_candidates`);
  await ready(page);
  await settle(page);
  await shot(page, "04-research-s2-rgb-clear-mask-candidates");

  await page.goto(BASE + `${R}&rl=amplitude,roi,measurement_quality@70`);
  await ready(page);
  await settle(page);
  await page.getByRole("button", { name: /Layer information: Measurement quality/ }).click();
  await shot(page, "05-research-amplitude-unassessed-quality");

  await page.goto(BASE + `${R}&rl=phase_consistency,roi`);
  await ready(page);
  await settle(page);
  await page.getByRole("button", { name: /Layer information: Filtered phase consistency/ }).click();
  await page.getByTestId("research-compare").scrollIntoViewIfNeeded();
  await shot(page, "06-research-phase-consistency-vs-coherence");

  // right panel, full height (provenance, acquisitions, limitations)
  await page.setViewportSize({ width: 1600, height: 3400 });
  await page.goto(BASE + R);
  await ready(page);
  await settle(page, 2500);
  const right = page.locator(".ex-right");
  for (const s of await right.locator("details").all()) await s.evaluate((d) => (d.open = true));
  await right.screenshot({ path: `${OUT}/07-research-metadata-panel.png` });
  console.log("✓ 07-research-metadata-panel");
  await c.close();
}

// 8: Russian; 9: light theme
{
  const { c, page } = await ctx({ locale: "ru", panels: PANELS });
  await page.goto(BASE + `${R}&rl=s2_rgb,coherence@60,roi`);
  await ready(page);
  await settle(page);
  await clickMap(page, 0.6, 0.35);
  await shot(page, "08-research-ru-point-values");
  await c.close();
}
{
  const { c, page } = await ctx({ theme: "light", panels: PANELS });
  await page.goto(BASE + `${R}&rl=ndwi,roi,threshold@80&th=0.5`);
  await ready(page);
  await settle(page);
  await shot(page, "09-research-light-ndwi-threshold");
  await c.close();
}

// 10–12: separation and entry points
{
  const { c, page } = await ctx({ panels: PANELS });
  await page.goto(BASE + "/app/explorer?site=demo-tsf-a");
  await settle(page);
  await shot(page, "10-demo-mode-unchanged-with-mode-switch");
  await page.goto(BASE + "/app/sites/altyntau");
  await settle(page, 1500);
  await shot(page, "11-altyntau-site-link-readiness-unchanged", { fullPage: true });
  await page.goto(BASE + "/research");
  await settle(page, 1500);
  await page.getByTestId("research-experimental").scrollIntoViewIfNeeded();
  await shot(page, "12-research-page-experimental-section");
  await c.close();
}

// 13: mobile
{
  const { c, page } = await ctx({ device: devices["Pixel 7"] });
  await page.goto(BASE + R);
  await ready(page);
  await settle(page);
  await clickMap(page, 0.5, 0.4);
  await shot(page, "13-research-mobile-point-values");
  await c.close();
}

await browser.close();
if (errors.length) {
  console.error("page errors:\n" + errors.join("\n"));
  process.exitCode = 1;
}
