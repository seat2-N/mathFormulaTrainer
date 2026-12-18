import { defineConfig } from "vite";
import { cpSync } from "node:fs";
export default defineConfig({
  base: "/mathFormulaTrainer/",
  plugins: [
    {
      name: "local-fonts",
      buildStart() {
        cpSync("node_modules/mathlive/fonts", "public/fonts", {
          recursive: true,
        });
      },
    },
  ],
});
