import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const ROUTES: [string, RegExp][] = [
  ["/", /Satellite monitoring/],
  ["/research", /Research & methodology/],
  ["/app/overview", /Monitoring overview/],
  ["/app/sites/varvara-tsf-2/quality", /Varvara TSF-2/],
  ["/app/sites/demo-tsf-a", /Demo TSF A/],
  ["/app/sites/demo-tsf-a/quality", /Demo TSF A/],
  ["/app/sites/altyntau", /Altyntau/],
  ["/app/deformation", /Deformation analytics/],
  ["/app/optical", /Optical change analytics/],
  ["/app/review", /Anomaly review/],
  ["/app/research", /Research & methodology/],
  ["/app/acquisitions", /Data acquisition catalogue/],
  ["/app/processing", /Processing history/],
  ["/app/reports", /Reports/],
  ["/app/settings", /Settings/],
];

/** Fresh English, dark-theme state for every test. */
async function prepare(page: Page) {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("e2e-init")) {
      localStorage.clear();
      localStorage.setItem(
        "vais-geo-prefs",
        JSON.stringify({ state: { locale: "en", theme: "dark", coordFormat: "decimal", basemap: "none" }, version: 1 }),
      );
      sessionStorage.setItem("e2e-init", "1");
    }
  });
}

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/openfreemap|Failed to load resource/i.test(m.text())) errors.push(m.text());
  });
  return errors;
}

test.beforeEach(async ({ page }) => prepare(page));

for (const [path, heading] of ROUTES) {
  test(`renders ${path} without errors`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toHaveText(heading);
    if (path.startsWith("/app")) await expect(page.getByRole("note")).toContainText("synthetic");
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
  });
}

test("explorer: select object, layers, legend, timeline, inspection", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/app/explorer");
  await page.getByRole("button", { name: /Demo TSF A/ }).click();
  await expect(page).toHaveURL(/site=demo-tsf-a/);
  const legend = page.getByTestId("legend-insar.los_velocity");
  await expect(legend).toContainText("mm/yr");
  await expect(legend).toContainText("No valid measurement");
  await expect(legend).toContainText("toward satellite");

  await page.getByLabel("Coherence", { exact: true }).check();
  await expect(page.getByTestId("legend-insar.coherence")).toBeVisible();
  await expect(page).toHaveURL(/insar\.coherence/);

  const ticks = page.getByRole("group", { name: "Timeline" }).getByRole("button");
  await expect(ticks.first()).toBeVisible();
  await ticks.nth(20).click();
  await expect(page).toHaveURL(/[?&]t=\d{4}-\d{2}-\d{2}/);

  await page.waitForTimeout(1500); // fly-to animation
  const map = page.locator(".ex-map .maplibregl-canvas").first();
  const box = (await map.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.75, box.y + box.height * 0.75);
  await expect(page.getByRole("dialog", { name: "Pixel inspection" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("real research sites show a readiness checklist, never measurements", async ({ page }) => {
  await page.goto("/app/sites/altyntau");
  await expect(page.getByText("No map for this object")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Data readiness" })).toBeVisible();
  await expect(page.getByText("Processed InSAR products")).toBeVisible();
  await expect(page.locator(".readiness .mark-ok")).toHaveCount(0);
  await expect(page.locator(".chart")).toHaveCount(0);
  await page.goto("/app/sites/varvara-tsf-1/deformation");
  await expect(page.getByRole("heading", { name: "Data readiness" })).toBeVisible();
  await expect(page.locator(".chart")).toHaveCount(0);
});

test("landing shows authentic Sentinel-2 imagery with attribution and labelled demo products", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator(".hero-sat img");
  await expect(hero).toHaveAttribute("src", "/images/s2-ekibastuz-20250704.webp");
  expect(await hero.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1600);
  await expect(page.locator(".hero-sat figcaption")).toContainText("Contains modified Copernicus Sentinel data 2025");
  await expect(page.locator(".product-strip .demo-badge")).toHaveCount(2);
});

test("explorer side panels collapse, reopen and resize", async ({ page }) => {
  await page.goto("/app/explorer?site=demo-tsf-a");
  const left = page.getByRole("complementary", { name: "Objects and layers" });
  await expect(left).toBeVisible();
  const before = (await left.boundingBox())!.width;
  const sep = page.getByRole("separator", { name: "Resize panel" }).first();
  await sep.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await expect.poll(async () => (await left.boundingBox())!.width).toBeGreaterThan(before + 40);
  await left.getByRole("button", { name: "Collapse panel" }).click();
  await expect(left).toBeHidden();
  await page.getByRole("button", { name: "Objects and layers" }).click();
  await expect(left).toBeVisible();
});

test("charts offer an accessible table view", async ({ page }) => {
  await page.goto("/app/sites/demo-tsf-a/deformation");
  await page.getByRole("button", { name: "Table" }).first().click();
  const table = page.locator(".chart-table table").first();
  await expect(table).toBeVisible();
  await expect(table).toContainText("No valid observation");
});

test("review: note and decision are recorded in the audit trail (demo, local only)", async ({ page }) => {
  await page.goto("/app/review?flag=demo-tsf-a-F001");
  await expect(page.getByText("Demonstration: changes are kept in this browser only")).toBeVisible();
  await page.getByPlaceholder("Observation, context, next step…").fill("Checked coherence; request drone survey");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByRole("list", { name: "Audit trail" })).toContainText("Checked coherence");
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(page.getByRole("list", { name: "Audit trail" })).toContainText("Needs field check");
});

test("language switch to Russian", async ({ page }) => {
  await page.goto("/app/overview");
  await page.getByRole("button", { name: "RU" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Обзор мониторинга");
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
});

test("CSV exports of synthetic data are prefixed DEMO_", async ({ page }) => {
  await page.goto("/app/acquisitions");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export CSV" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^DEMO_/);
});

test("edge API answers problem+json while the Engine is not connected", async ({ request }) => {
  const res = await request.get("/api/v1/sites");
  expect(res.status()).toBe(503);
  expect((await res.json()).code).toBe("api_not_configured");
});

for (const path of [
  "/",
  "/app/overview",
  "/app/review?flag=demo-tsf-a-F001",
  "/app/settings",
  "/app/sites/varvara-tsf-1",
]) {
  for (const theme of ["dark", "light"] as const) {
    test(`a11y: ${path} (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => {
        localStorage.setItem(
          "vais-geo-prefs",
          JSON.stringify({ state: { locale: "en", theme: t, coordFormat: "decimal", basemap: "none" }, version: 1 }),
        );
      }, theme);
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      await page.waitForTimeout(800);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .exclude(".maplibregl-canvas")
        .exclude(".chart")
        .analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(
        serious.map(
          (v) =>
            `${v.id}: ${v.nodes
              .map((n) => n.target.join(" "))
              .slice(0, 3)
              .join(" | ")}`,
        ),
      ).toEqual([]);
    });
  }
}
