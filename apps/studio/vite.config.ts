import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { existsSync, readdirSync } from "node:fs";

// Use the packages' source directly, so the demo needs no build step.
const pkgDir = fileURLToPath(new URL("../../packages/", import.meta.url));
const alias = Object.fromEntries(
  readdirSync(pkgDir)
    .filter((n) => existsSync(`${pkgDir}${n}/src/index.ts`))
    .map((n) => [`@pss/${n}`, `${pkgDir}${n}/src/index.ts`]),
);

export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 900 },
  resolve: { alias },
  server: { fs: { allow: [fileURLToPath(new URL("../../", import.meta.url))] } },
});
