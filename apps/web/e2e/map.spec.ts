/** Step P5.4 + E.2: the Evidence Map Studio. Uses real concepts and tests from the database. */
import { expect, test } from "@playwright/test";

test("the evidence map shows pairs with tests, legend swatches, and clicking a cell opens the inline pair inspector", async ({ page }) => {
  await page.goto("/map");
  await expect(page.getByTestId("evidence-map")).toBeVisible();
  await expect(page.getByTestId("map-summary")).toContainText("ô có kiểm định");
  await expect(page.getByTestId("map-legend")).toBeVisible();
  await expect(page.getByRole("navigation").getByRole("link", { name: "Bản đồ bằng chứng" })).toBeVisible();

  const cellBtn = page.locator(".map-grid-v2 td button.map-cell-btn").first();
  await expect(cellBtn).toBeVisible();
  const title = (await cellBtn.getAttribute("title"))!;
  expect(title).toMatch(/→.*: \d+ .*từ \d+/);

  await cellBtn.click();
  await expect(page).toHaveURL(/\/map\?iv=.+&dv=.+/);
  const inspector = page.getByTestId("map-inspector");
  await expect(inspector).toBeVisible();
  await expect(inspector.getByRole("link", { name: /Mở trên Khám phá/ })).toBeVisible();
  await expect(inspector.getByTestId("map-export-csv-pair")).toBeVisible();

  await page.getByRole("button", { name: /Mạng Định danh/ }).click();
  await expect(page.getByTestId("map-network")).toBeVisible();

  await page.getByRole("button", { name: /Phát hiện Khoảng trống/ }).click();
  await expect(page.getByTestId("map-gaps")).toBeVisible();
});

test("metafor CSV export endpoint returns valid UTF-8 CSV with Fisher's z columns", async ({ request }) => {
  const res = await request.get("/map/csv");
  expect(res.status()).toBe(200);
  const text = await res.text();
  expect(text).toContain("iv_id,iv_name,dv_id,dv_name");
  expect(text).toContain("fisher_z,vi_z");
});

test("the map is readable without colour: every filled cell states its numbers, and an empty cell is labelled", async ({ page }) => {
  await page.goto("/map");
  const first = page.locator(".map-grid-v2 td button.map-cell-btn").first();
  await expect(first.locator("strong")).toHaveText(/^\d+$/);
  await expect(first).toContainText("bài");
  await expect(page.locator("td.empty").first()).toHaveAttribute("aria-label", /không có kiểm định/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 || !!document.querySelector(".map-grid-scroll"))).toBe(true);
});
