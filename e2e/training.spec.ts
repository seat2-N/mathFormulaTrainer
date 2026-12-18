import { test, expect } from "@playwright/test";
test("Ввод дроби, журнал, перезагрузка и смена профиля", async ({
  page,
}, info) => {
  await page.goto("/mathFormulaTrainer/");
  await page.waitForFunction(() => !!localStorage["session:Гость"]);
  await page.evaluate(() => {
    const key = "session:Гость";
    localStorage[key] = JSON.stringify({
      ...JSON.parse(localStorage[key]),
      plan: undefined,
      level: 3,
      seed: 0,
    });
  });
  await page.reload();
  const press = async (name: string) => {
    const btn = page.getByRole("button", { name, exact: true });
    if (info.project.name === "mobile") await btn.tap();
    else await btn.click();
  };
  for (const k of ["x", "(", "c", "+", "1", ")", "▭⁄▭", "a", "Проверить"])
    await press(k);
  await expect(page.locator(".good")).toContainText("Верно");
  await page.reload();
  await expect(page.locator("math-field")).toHaveJSProperty(
    "value",
    "\\frac{x(c+1)}{a}",
  );
  await press("Дальше →");
  await press("Подсказка");
  await press("Пропустить");
  await press("Прогресс");
  await expect(page.getByText("Решено 1", { exact: true })).toBeVisible();
  page.once("dialog", (d) => d.accept("Тест"));
  await page.getByLabel("Профиль").selectOption("");
  await expect(page.getByText("Решено 0", { exact: true })).toBeVisible();
  await page.getByLabel("Профиль").selectOption("Гость");
  await expect(page.getByText("Решено 1", { exact: true })).toBeVisible();
  await press("Тренировка");
  await expect(page.getByText("Задание 3 из 10")).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBe(true);
});
test("Квадрат дроби после правки в MathLive", async ({ page }) => {
  await page.goto("/mathFormulaTrainer/");
  await page.waitForFunction(() => !!localStorage["session:Гость"]);
  await page.evaluate(() => {
    const key = "session:Гость";
    localStorage[key] = JSON.stringify({
      ...JSON.parse(localStorage[key]),
      plan: undefined,
      level: 4,
      seed: 10562,
    });
  });
  await page.reload();
  await page.getByText("Показать решение").click();
  const field = page.locator("math-field");
  await field.evaluate((el) => {
    const f = el as HTMLElement & { value: string };
    f.value = "(\\frac{m}{x}){}^2\\cdot y{}";
  });
  await page.getByRole("button", { name: "Проверить" }).click();
  await expect(page.locator(".good")).toContainText("Верно");
});
