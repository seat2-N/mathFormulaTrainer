import { test, expect } from "@playwright/test";
test("Проверка манифеста и условий установки Chromium", async ({
  page,
  context,
}) => {
  await page.goto("/mathFormulaTrainer/");
  await expect(page.locator("footer>span").nth(1)).toContainText(
    "Можно работать без сети",
    { timeout: 15000 },
  );
  const cdp = await context.newCDPSession(page);
  const m = await cdp.send("Page.getAppManifest");
  expect(m.errors).toEqual([]);
  const result = await cdp.send("Page.getInstallabilityErrors");
  expect(result.installabilityErrors).toEqual([]);
});
