import { test, expect } from "@playwright/test";
import { applied } from "../src/applied";
import { formula } from "../src/math";
test("ОГЭ — ввод двух ответов, перезагрузка, статистика и журнал", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/mathFormulaTrainer/");
  await click("ОГЭ");
  await page.waitForFunction(() => !!localStorage["oge:Гость"]);
  await page.evaluate(() => {
    const key = "oge:Гость";
    localStorage[key] = JSON.stringify({
      ...JSON.parse(localStorage[key]),
      topic: 2,
      seed: 0,
    });
  });
  await page.reload();
  await click("ОГЭ");
  for (const k of ["s", "▭⁄▭", "v", "Проверить формулу"]) await click(k);
  await expect(page.getByLabel("Числовой ответ")).toBeVisible();
  await page.reload();
  await click("ОГЭ");
  await page.getByLabel("Числовой ответ").fill("0");
  await click("Проверить число");
  await expect(
    page.getByText("Перепроверь подстановку", { exact: false }),
  ).toBeVisible();
  await page
    .getByLabel("Числовой ответ")
    .fill(String(applied(2, 0, 0).value).replace(".", ","));
  await click("Проверить число");
  await expect(page.getByText("Верно! Оба этапа пройдены.")).toBeVisible();
  await click("Прогресс");
  await expect(page.locator(".exercise")).toHaveCount(1);
  await page.locator(".exercise summary").click();
  await expect(page.locator(".exercise li")).toHaveCount(3);
  await expect(page.locator(".exercise .outcome")).toContainText("Со второй");
  await page.getByLabel("Период графика").selectOption("28");
  await expect(page.locator(".plot button")).toHaveCount(28);
  await page.locator(".awards summary").click();
  await expect(page.locator(".badgeGrid .earned")).toHaveCount(1);
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBe(true);
});
test("Разбор не засчитывается как самостоятельный успех", async ({ page }) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/mathFormulaTrainer/");
  await click("ОГЭ");
  await click("Разбор");
  const state = await page.evaluate(() =>
    JSON.parse(localStorage["oge:Гость"]),
  );
  const a = applied(state.topic, state.index, state.seed);
  await page.locator(".oge math-field").evaluate((el, v) => {
    const f = el as HTMLElement & { value: string };
    f.value = v;
    f.dispatchEvent(new Event("input", { bubbles: true }));
  }, formula(a.q.answer));
  await click("Проверить формулу");
  await page.getByLabel("Числовой ответ").fill(String(a.value));
  await click("Проверить число");
  await expect(page.getByText("Верно! Оба этапа пройдены.")).toBeVisible();
  await click("Прогресс");
  await expect(page.locator(".exercise .outcome")).toHaveText("С помощью");
});
