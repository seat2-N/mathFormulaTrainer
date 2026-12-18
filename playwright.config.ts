import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  webServer: {
    command: "npm run preview",
    url: "http://127.0.0.1:4173/mathFormulaTrainer/",
  },
  use: {
    baseURL: "http://127.0.0.1:4173",
    launchOptions: { executablePath: process.env.CHROME_PATH },
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    {
      name: "mobile",
      use: {
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
    },
  ],
});
