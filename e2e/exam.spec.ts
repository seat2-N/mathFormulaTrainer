import { test, expect } from "@playwright/test";
test("Диагностика, черновик, проверка после сдачи и повторение", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/mathFormulaTrainer/");
  await click("Проверка");
  await click("Начать диагностику");
  await expect(page.getByRole("button", { name: "Подсказка" })).toHaveCount(0);
  await click("0");
  await click("Дальше →");
  await click("Прогресс");
  await expect(page.locator(".exercise")).toHaveCount(0);
  await page.reload();
  await click("Проверка");
  await click("Продолжить работу");
  await click("Назад");
  await expect(page.locator(".paperTest math-field")).toHaveJSProperty(
    "value",
    "0",
  );
  page.once("dialog", (d) => d.accept());
  await click("Сдать работу");
  await expect(page.getByText("Ошибок 1 · Пропущено 9")).toBeVisible();
  await expect(page.locator(".report details")).toHaveCount(10);
  const first = page.locator(".report details").first();
  await first.locator("summary").click();
  const response = first.locator("p").filter({ hasText: "Твой ответ" });
  await expect(response).not.toContainText("—");
  await expect(response.locator(".math")).toContainText("=");
  const skipped = page.locator(".report details").nth(1);
  await skipped.locator("summary").click();
  await expect(skipped.getByText("Ответ не введён")).toBeVisible();
  await page
    .getByRole("button", { name: "Повторить", exact: true })
    .first()
    .click();
  await expect(page.getByText("Задание 1 из 5")).toBeVisible();
  await click("Подсказка");
  await click("К списку тем");
  await click("Проверка");
  await click("Прогресс");
  await page
    .getByRole("combobox", { name: "Режим", exact: true })
    .selectOption("diagnostic");
  await expect(page.locator(".exercise")).toHaveCount(10);
  await page
    .getByRole("combobox", { name: "Результат", exact: true })
    .selectOption("missed");
  await expect(page.locator(".exercise")).toHaveCount(1);
});
test("Контрольная на выбранном уровне, итог и повторное открытие", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/mathFormulaTrainer/");
  await click("Проверка");
  await page.getByLabel("Уровень контрольной").selectOption("3");
  await click("Начать контрольную");
  await click("Задание 20");
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBe(true);
  page.once("dialog", (d) => d.accept());
  await click("Сдать работу");
  await expect(page.getByText("Оценка 2", { exact: false })).toBeVisible();
  await click("← К списку работ");
  await page.locator(".work").click();
  await expect(page.locator(".report details")).toHaveCount(20);
});
import { question, type Draft } from "../src/exam";
import { formula } from "../src/math";
test("Полная контрольная без досрочного раскрытия решений", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/mathFormulaTrainer/");
  await click("Проверка");
  await click("Начать контрольную");
  const d: Draft = await page.evaluate(() =>
    JSON.parse(localStorage["draft:Гость"]),
  );
  for (let i = 0; i < 20; i++) {
    const field = page.locator(".paperTest math-field");
    await field.evaluate(
      (el, v) => {
        const f = el as HTMLElement & { value: string };
        f.value = v;
        f.dispatchEvent(new Event("input", { bubbles: true }));
      },
      formula(question(d, i).answer),
    );
    await expect(page.locator(".paperTest small").first()).toContainText(
      "Заполнено " + (i + 1) + " из 20",
    );
    if (i < 19) await click("Дальше →");
  }
  await expect(page.locator(".paperTest .good")).toHaveCount(0);
  page.once("dialog", (d) => d.accept());
  await click("Сдать работу");
  await expect(page.getByText("Контрольная · 20 из 20")).toBeVisible();
  await expect(page.getByText("Оценка 5", { exact: false })).toBeVisible();
});
