import { test, expect } from "@playwright/test";
test("Первый визит, автономный перезапуск, журнал и шрифты", async ({
  page,
  context,
}) => {
  const url = "/mathFormulaTrainer/";
  await page.goto(url);
  await expect(page.locator("footer>span").nth(1)).toContainText(
    "Можно работать без сети",
    { timeout: 20000 },
  );
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const manifest = await page.evaluate(
    async () => await (await fetch("./manifest.webmanifest")).json(),
  );
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("./");
  for (const icon of manifest.icons)
    expect(
      (await page.request.get(new URL(icon.src, page.url()).href)).ok(),
    ).toBe(true);
  await page.getByRole("button", { name: "Пропустить", exact: true }).click();
  await expect(page.getByText("Задание 2 из 10")).toBeVisible();
  await context.setOffline(true);
  const offline = await context.newPage();
  await page.close();
  await offline.goto(url + "?offline");
  await expect(offline.getByText("Задание 2 из 10")).toBeVisible();
  await expect(offline.locator("math-field")).toBeVisible();
  const cached = await offline.evaluate(async () => {
    const keys = await caches.keys();
    const cache = await caches.open(keys.find((k) => k.startsWith("vyrazi-"))!);
    const files = await cache.keys();
    const fonts = files.filter((f) => f.url.endsWith(".woff2"));
    return (
      fonts.length > 0 &&
      (await Promise.all(fonts.map(async (f) => (await fetch(f)).ok))).every(
        Boolean,
      )
    );
  });
  expect(cached).toBe(true);
  await offline.getByRole("button", { name: "Прогресс", exact: true }).click();
  await expect(offline.locator(".exercise")).toHaveCount(1);
  await offline.getByRole("button", { name: "ОГЭ", exact: true }).click();
  await expect(offline.locator(".oge math-field")).toBeVisible();
});
