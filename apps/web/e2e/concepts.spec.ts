import { expect, test } from "@playwright/test";

test.describe("Concepts Studio & Construct Dossier", () => {
  test("lists canonical concepts grouped by domain, supports search and unmapped tab", async ({ page }) => {
    await page.goto("/concepts");
    await expect(page.getByTestId("concepts")).toBeVisible();
    await expect(page.getByTestId("concept-brand_trust")).toBeVisible();
    await expect(page.getByTestId("concept-brand_trust")).toContainText("Niềm tin thương hiệu");

    await page.getByTestId("concepts-search").fill("Brand Trust");
    await expect(page.getByTestId("concept-brand_trust")).toBeVisible();

    await page.getByTestId("tab-unmapped").click();
    await expect(page.getByTestId("unmapped-view")).toBeVisible();
  });

  test("opens /concepts/brand_trust dossier with nomological network, scales, guardrails and exports", async ({ page, request }) => {
    await page.goto("/concepts/brand_trust");
    await expect(page.getByTestId("concept-dossier-brand_trust")).toBeVisible();
    await expect(page.getByTestId("dossier-nomological")).toBeVisible();
    await expect(page.getByTestId("dossier-scales")).toBeVisible();
    await expect(page.getByTestId("dossier-guardrails")).toBeVisible();

    const wordHref = await page.getByTestId("dossier-export-word").getAttribute("href");
    const excelHref = await page.getByTestId("dossier-export-excel").getAttribute("href");
    expect(wordHref).toBe("/concepts/brand_trust/word");
    expect(excelHref).toBe("/concepts/brand_trust/excel");

    const wordRes = await request.get(wordHref!);
    expect(wordRes.status()).toBe(200);
    expect(wordRes.headers()["content-type"]).toContain("wordprocessingml.document");

    const excelRes = await request.get(excelHref!);
    expect(excelRes.status()).toBe(200);
    expect(excelRes.headers()["content-type"]).toContain("spreadsheetml.sheet");
  });

  test("filters Discover Scales tab by ?a= and hides irrelevant direction/role hints on single-concept empty state", async ({ page }) => {
    await page.goto("/?view=scales&a=Brand+Trust");
    await expect(page.getByTestId("scales-view")).toBeVisible();

    await page.goto("/?a=Brand+Awareness");
    await expect(page.getByTestId("empty")).toBeVisible();
    await expect(page.getByTestId("empty")).not.toContainText("Thử cả hai chiều");
    await expect(page.getByTestId("empty")).not.toContainText("Thử tất cả vai trò");
  });
});
