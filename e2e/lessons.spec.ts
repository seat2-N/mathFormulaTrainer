import { test, expect } from "@playwright/test";
test("Другой путь решения, возврат к тренировке и перенос урока", async ({
  page,
}, info) => {
  await page.goto("/mathFormulaTrainer/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Пропустить");
  await click("Обучение");
  if (info.project.name === "mobile")
    await page.getByLabel("Тема урока").selectOption("4");
  else await click("5 Множитель перед дробью");
  await click("Умножить обе части только на c");
  await expect(
    page.getByText("В знаменателе сумма.", { exact: false }),
  ).toBeVisible();
  await click("Умножить обе части на сумму c + 1");
  await click("Теория");
  await expect(page.getByText("Другой путь")).toBeVisible();
  await click("Продолжить урок");
  await click("Разделить обе части на a");
  await expect(page.getByText("Верно! Теперь b стоит отдельно.")).toBeVisible();
  await click("Числа → Буквы");
  await click("2");
  await click("Проверить");
  await expect(page.locator(".good:visible")).toContainText("Верно");
  await click("Дальше →");
  await click("Прогресс");
  await expect(page.locator(".exercise")).toHaveCount(1);
  await page.locator(".backups summary").click();
  const file = page.waitForEvent("download");
  await click("Сохранить профиль");
  const path = await (await file).path();
  page.once("dialog", (d) => d.accept());
  await page.locator("input[type=file]").setInputFiles(path!);
  await expect(page.getByLabel("Профиль", { exact: true })).toHaveValue(
    "Гость (2)",
  );
  await page.reload();
  await expect(page.locator("main strong:visible").first()).toHaveText(
    "Задание 2 из 10",
  );
  await click("Обучение");
  await expect(page.getByText("Верно! Теперь b стоит отдельно.")).toBeVisible();
  await click("Числа → Буквы");
  await expect(page.getByText("Задание 2 из 5")).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBe(true);
});
