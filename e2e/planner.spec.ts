import { test, expect } from "@playwright/test";
import { problem, type Plan } from "../src/planner";
test("Настройки, греческая клавиатура и повторение в сохранённой серии", async ({
  page,
}) => {
  await page.goto("/mathFormulaTrainer/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Настроить серию");
  await click("Снять все");
  await expect(
    page.getByRole("button", { name: "Начать серию" }),
  ).toBeDisabled();
  await page.locator(".templates input").first().check();
  await page.locator(".tuning select").selectOption("integer");
  await page.getByLabel("Греческие буквы", { exact: false }).check();
  await page.getByLabel("Чаще давать трудные темы").check();
  await click("Начать серию");
  await page.waitForFunction(
    () => JSON.parse(localStorage["session:Гость"]).plan.settings.greek,
  );
  const plan: Plan = await page.evaluate(
    () => JSON.parse(localStorage["session:Гость"]).plan,
  );
  const q = problem(plan.slots[0]);
  for (const key of q.answer) await click(key);
  await click("Проверить");
  await expect(page.locator(".good")).toContainText("Верно");
  await click("Дальше →");
  await click("Пропустить");
  await expect(page.getByText("Задание 3 из 10")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Задание 3 из 10")).toBeVisible();
  const updated: Plan = await page.evaluate(
    () => JSON.parse(localStorage["session:Гость"]).plan,
  );
  expect(updated.slots[7].reason).toBe("retry");
  expect(updated.slots.every((s) => s.position === 0)).toBe(true);
  await click("Настроить серию");
  await expect(page.getByLabel("Чаще давать трудные темы")).toBeChecked();
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBe(true);
  await click("Закрыть");
  await expect(page.getByText("Задание 3 из 10")).toBeVisible();
});
