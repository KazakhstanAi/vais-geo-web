import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Experimental Research mode: real M1.1 products, strictly separated from the synthetic demo. */

async function prepare(page: Page, theme: "dark" | "light" = "dark", locale = "en") {
  await page.addInitScript(
    ([t, l]) => {
      if (!sessionStorage.getItem("e2e-init")) {
        localStorage.clear();
        localStorage.setItem(
          "vais-geo-prefs",
          JSON.stringify({ state: { locale: l, theme: t, coordFormat: "decimal", basemap: "none" }, version: 1 }),
        );
        sessionStorage.setItem("e2e-init", "1");
      }
    },
    [theme, locale],
  );
}

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/openfreemap|Failed to load resource/i.test(m.text())) errors.push(m.text());
  });
  return errors;
}

async function openResearch(page: Page, query = "") {
  await page.goto(`/app/explorer?mode=research${query}`);
  await expect(page.getByTestId("research-threshold-count")).toBeVisible({ timeout: 20_000 });
}

async function clickMapCentre(page: Page) {
  await page.waitForTimeout(1500); // fit-bounds animation
  const map = page.locator(".ex-map .maplibregl-canvas").first();
  const box = (await map.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.35);
}

test.beforeEach(async ({ page }) => prepare(page));

test("mode switch separates demo and research, and clears mode-specific state", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/app/explorer?site=demo-tsf-a");
  await expect(page.getByRole("note").first()).toContainText("synthetic");
  await expect(page.locator(".chip-research")).toHaveCount(0);

  await page.getByRole("button", { name: "Experimental research" }).click();
  await expect(page).toHaveURL(/mode=research/);
  await expect(page).not.toHaveURL(/site=demo-tsf-a/);
  await expect(page.getByTestId("research-shell-banner")).toContainText("not deformation measurements");
  await expect(page.locator(".demo-badge")).toHaveCount(0);
  await expect(page.locator(".chip-synth")).toHaveCount(0);
  await expect(page.getByTestId("research-threshold-count")).toBeVisible({ timeout: 20_000 });

  await page.getByRole("button", { name: "Demo · synthetic" }).click();
  await expect(page).not.toHaveURL(/mode=research|rl=|th=/);
  await expect(page.getByRole("note").first()).toContainText("synthetic");
  await expect(page.locator(".chip-research")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("layer metadata shows manifest units, sensing dates and provenance", async ({ page }) => {
  await openResearch(page);
  await page.getByRole("button", { name: "Layer information: Primary SLC coherence" }).click();
  const meta = page.getByTestId("research-meta-coherence");
  await expect(meta.getByTestId("units")).toHaveText("unitless original SLC correlation estimator");
  await expect(meta).toContainText("2025-08-18 01:33 → 2025-08-30 01:34 UTC");
  await expect(meta).toContainText("ISCE2 2.6.5");
  await expect(meta.getByTestId("layer-measurement-quality")).toHaveText("Unassessed");
  await expect(meta).toContainText("Numerical support100.0 % · SAR numerical support within derived ROI");
  await expect(meta).not.toContainText(/Quality\s*100/);

  await page.getByRole("checkbox", { name: "Wrapped phase, filtered" }).check();
  const phase = page.getByTestId("research-legend-phase");
  await expect(phase.getByTestId("legend-unit")).toHaveText("rad");
  await expect(phase).toContainText("−π");
  await expect(phase).toContainText("Cyclic scale");

  await page.getByRole("checkbox", { name: "SAR amplitude, uncalibrated" }).check();
  await expect(page.getByTestId("research-legend-amplitude").getByTestId("legend-unit")).toHaveText(
    "uncalibrated amplitude",
  );

  await page.getByRole("button", { name: "Layer information: Sentinel-2 true colour" }).click();
  await expect(page.getByTestId("research-meta-s2_rgb")).toContainText("2025-08-19 06:34 UTC");

  const acq = page.getByTestId("research-acquisitions");
  await expect(acq).toContainText("S1C_IW_SLC__1SDV_20250818T013345");
  await expect(acq).toContainText("Temporal baseline 12 days");
  await expect(page.getByTestId("research-provenance")).toContainText("4 azimuth × 20 range");
  await expect(page.getByTestId("research-provenance")).toContainText("not run");
  await expect(page.getByTestId("research-dates")).toContainText("2025-08-19");
});

test("measurement quality is shown as unassessed, including at a point", async ({ page }) => {
  await openResearch(page);
  await expect(page.getByTestId("research-quality-badge")).toHaveText("Unassessed");
  await expect(page.getByTestId("research-quality")).toContainText("102,448 grid cells carry code 255");
  await expect(page.getByTestId("research-quality")).toContainText("not assessed");
  await clickMapCentre(page);
  const dlg = page.getByTestId("research-inspect");
  await expect(dlg).toBeVisible();
  await expect(dlg.getByTestId("inspect-measurement-quality")).toHaveText("Unassessed (255)");
  await expect(dlg.getByTestId("inspect-coherence")).toHaveText(/^0\.\d{3}$/);
  await expect(dlg.getByTestId("inspect-phase")).toHaveText(/^−?-?\d\.\d{3} rad$/);
  await expect(dlg).not.toContainText(/mm|velocity|displacement/i);
});

test("coherence threshold selection reproduces the QC table", async ({ page }) => {
  await openResearch(page);
  const count = page.getByTestId("research-threshold-count");
  await expect(count).toContainText("20,132 of 32,941");
  await expect(page.getByTestId("research-threshold-qc")).toContainText("matches");
  const slider = page.getByRole("slider", { name: "Coherence threshold" });
  await slider.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  await expect(count).toContainText("3,347 of 32,941");
  await expect(page.getByTestId("research-threshold-qc")).toContainText("3,347 cells, matches");
  await expect(page).toHaveURL(/th=0\.6/);
  await page.getByLabel("Show selection on map").check();
  await expect(page.getByTestId("research-legend-threshold")).toContainText("≥ 0.60");
});

test("opacity is adjustable and shareable through the URL", async ({ page }) => {
  await openResearch(page);
  const item = page.getByTestId("research-layer-coherence");
  await item.getByRole("slider").fill("40");
  await expect(page).toHaveURL(/rl=[^&]*coherence%4040|rl=[^&]*coherence@40/);
});

test("primary SLC coherence is distinguished from filtered phase consistency", async ({ page }) => {
  await openResearch(page);
  const cmp = page.getByTestId("research-compare");
  await expect(cmp).toContainText("0.437");
  await expect(cmp).toContainText("0.971");
  await expect(cmp).toContainText("not coherence");
  await expect(page.getByTestId("research-layer-phase_consistency")).toContainText("diagnostic");
});

test("research mode shows no displacement, velocity or anomaly results", async ({ page }) => {
  await openResearch(page);
  for (const key of ["phase", "amplitude", "ndwi", "scl", "phase_consistency"])
    await page.getByTestId(`research-layer-${key}`).getByRole("checkbox").check();
  const legend = page.getByRole("region", { name: "Legend" });
  await expect(legend).not.toContainText(/mm\/yr|mm\b|velocity|displacement|anomaly|probability/i);
  await expect(page.locator(".ex-left")).not.toContainText(/mm\/yr|velocity|anomaly flags/i);
  await expect(page.getByTestId("research-not-shown")).toContainText("Displacement or velocity");
  await expect(page.locator(".chip-synth")).toHaveCount(0);
});

test("research products are listed with limitations in Russian", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.removeItem("e2e-init"));
  await prepare(page, "dark", "ru");
  await openResearch(page);
  await expect(page.getByTestId("research-quality-badge")).toHaveText("Не оценено");
  await expect(page.getByTestId("research-limitations")).toContainText("не является утверждённой границей");
  await expect(page.getByTestId("research-threshold-count")).toContainText("из");
});

for (const theme of ["dark", "light"] as const) {
  test(`a11y: research mode (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => {
      localStorage.setItem(
        "vais-geo-prefs",
        JSON.stringify({ state: { locale: "en", theme: t, coordFormat: "decimal", basemap: "none" }, version: 1 }),
      );
    }, theme);
    await openResearch(page);
    await page.getByRole("button", { name: "Layer information: Primary SLC coherence" }).click();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .exclude(".maplibregl-canvas")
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

test("Altyntau site page links to research mode without changing readiness", async ({ page }) => {
  await page.goto("/app/sites/altyntau");
  await expect(page.getByRole("heading", { name: "Data readiness" })).toBeVisible();
  await expect(page.locator(".readiness .mark-ok")).toHaveCount(0);
  const note = page.getByTestId("site-research-link");
  await expect(note).toContainText("do not change this object's measurement status");
  await note.getByRole("link", { name: "Open experimental research layers" }).click();
  await expect(page).toHaveURL(/mode=research/);
  await expect(page.getByTestId("research-shell-banner")).toBeVisible();
});
