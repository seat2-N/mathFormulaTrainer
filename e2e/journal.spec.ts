import { test, expect } from "@playwright/test";
test("Журнал, фильтры и восстановление без замены профиля", async ({
  page,
}) => {
  await page.goto("/mathFormulaTrainer/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("3 Скобки и дроби");
  await click("Подсказка");
  await click("Подсказка");
  await click("Пропустить");
  await click("Показать решение");
  await click("Прогресс");
  const cards = page.locator(".exercise");
  await expect(cards).toHaveCount(2);
  await cards.last().locator("summary").click();
  await expect(cards.last().locator("li")).toHaveCount(3);
  await expect(cards.last()).toContainText("Подсказок 2");
  await page.getByLabel("Результат").selectOption("skip");
  await expect(cards).toHaveCount(1);
  await click("Сбросить фильтры");
  await expect(cards).toHaveCount(2);
  await page.locator(".backups summary").click();
  const file = page.waitForEvent("download");
  await click("Сохранить все профили");
  const path = await (await file).path();
  const input = page.locator("input[type=file]");
  await input.setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(
    page.getByText("Импорт отменён.", { exact: false }),
  ).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await input.setInputFiles(path!);
  await expect(page.getByLabel("Профиль", { exact: true })).toHaveValue(
    "Гость (2)",
  );
  await expect(cards).toHaveCount(2);
  await page.reload();
  await expect(page.getByText("Задание 2 из 10")).toBeVisible();
  await click("Прогресс");
  await page.getByLabel("Профиль", { exact: true }).selectOption("Гость");
  await expect(cards).toHaveCount(2);
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBe(true);
});
