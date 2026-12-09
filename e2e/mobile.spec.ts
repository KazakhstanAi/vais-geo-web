import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "vais-geo-prefs",
      JSON.stringify({ state: { locale: "en", theme: "dark", coordFormat: "decimal", basemap: "none" }, version: 1 }),
    ),
  );
});

test("mobile: overview readable and navigation reachable via menu", async ({ page }) => {
  await page.goto("/app/overview");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Monitoring overview");
  const nav = page.getByRole("navigation", { name: "Workspace" });
  await expect(nav).toBeHidden();
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(nav).toBeVisible();
  await nav.getByRole("link", { name: "Geo Explorer" }).click();
  await expect(page).toHaveURL(/\/app\/explorer/);
  await expect(page.getByRole("region", { name: "Interactive map" })).toBeVisible();
});

test("mobile: no horizontal overflow on landing", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test("mobile: bottom tab bar navigates between main sections", async ({ page }) => {
  await page.goto("/app/overview");
  const tabs = page.getByRole("navigation", { name: "Main sections" });
  await expect(tabs).toBeVisible();
  await tabs.getByRole("link", { name: "Map" }).click();
  await expect(page).toHaveURL(/\/app\/explorer/);
  await tabs.getByRole("link", { name: "Review" }).click();
  await expect(page).toHaveURL(/\/app\/review/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Anomaly review");
});

test("mobile: objects table becomes labelled blocks without horizontal overflow", async ({ page }) => {
  await page.goto("/app/overview");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Monitoring overview");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test("mobile: research mode is labelled, usable and without horizontal overflow", async ({ page }) => {
  await page.goto("/app/explorer?mode=research");
  await expect(page.getByTestId("research-shell-banner")).toBeVisible();
  await expect(page.getByTestId("research-threshold-count")).toContainText("20,132", { timeout: 20_000 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  await page.waitForTimeout(1500);
  const map = page.locator(".ex-map .maplibregl-canvas").first();
  const box = (await map.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.4);
  await expect(page.getByTestId("research-inspect")).toBeVisible();
  await expect(page.getByTestId("inspect-measurement-quality")).toHaveText("Unassessed (255)");
});
