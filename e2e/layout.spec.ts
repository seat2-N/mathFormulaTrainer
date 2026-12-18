import { test, expect } from "@playwright/test";
test("На узком экране каждая вкладка помещается по ширине", async ({
  page,
}, info) => {
  await page.setViewportSize({
    width: info.project.name === "mobile" ? 320 : 1024,
    height: 740,
  });
  await page.goto("/mathFormulaTrainer/");
  for (const name of [
    "Тренировка",
    "Обучение",
    "Теория",
    "Числа → Буквы",
    "Проверка",
    "ОГЭ",
    "Прогресс",
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(
      page.getByRole("button", { name, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name,
    ).toBe(true);
  }
});
