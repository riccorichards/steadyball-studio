import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { readdirSync, existsSync } from "node:fs";

// Resolve every @pss/<name> import to its source, so tests never need a build.
const pkgDir = fileURLToPath(new URL("./packages/", import.meta.url));
const alias = Object.fromEntries(
  readdirSync(pkgDir)
    .filter((name) => existsSync(`${pkgDir}${name}/src/index.ts`))
    .map((name) => [`@pss/${name}`, `${pkgDir}${name}/src/index.ts`]),
);

export default defineConfig({
  resolve: { alias },
  test: {
    include: ["packages/*/test/**/*.test.ts", "packages/*/test/**/*.test.tsx", "apps/*/test/**/*.test.ts"],
    // Screen tests play real animations; give slow machines room.
    testTimeout: 20_000,
  },
});
