import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
test("Автономный файл работает без сервера и доступа к сети", async ({
  page,
  context,
}) => {
  await context.setOffline(true);
  await page.goto(pathToFileURL("release/Vyrazi-2.0.2.html").href);
  await expect(
    page.getByText("Автономный файл", { exact: true }),
  ).toBeVisible();
  await expect(page.locator("math-field")).toBeVisible();
  await page.getByRole("button", { name: "Пропустить", exact: true }).click();
  await expect(page.getByText("Задание 2 из 10")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Задание 2 из 10")).toBeVisible();
  await page.getByRole("button", { name: "Прогресс", exact: true }).click();
  await expect(page.locator(".exercise")).toHaveCount(1);
});
