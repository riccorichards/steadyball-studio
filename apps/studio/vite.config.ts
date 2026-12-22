import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { reelRunner } from "./reel-runner";
import { teamApi } from "./team-api";
import { playbookApi } from "./playbook-api";
import { appRuntime, workletsPlugin } from "./app-runtime";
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
  // reelRunner: the Reels page's "Create MP4" (local dev server only, E318)
  plugins: [
    // appRuntime: the test phone runs the app's own puzzle screen (D24)
    appRuntime(fileURLToPath(new URL("../../", import.meta.url))),
    react({ babel: (id) => ({ plugins: /vendor[\\/]steadyball[\\/]apps[\\/]mobile/.test(id) ? [workletsPlugin] : [] }) }),
    reelRunner(fileURLToPath(new URL("../../", import.meta.url))),
    // teamApi: the Team page's numbers (docs/pm/specs/team-dashboard.md)
    teamApi(fileURLToPath(new URL("../../", import.meta.url))),
    // playbookApi: the Playbook page's save and check-play (docs/pm/specs/playbook-recorder.md)
    playbookApi(fileURLToPath(new URL("../../", import.meta.url))),
  ],
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        reels: fileURLToPath(new URL("./reels.html", import.meta.url)),
        team: fileURLToPath(new URL("./team.html", import.meta.url)),
        "app-player": fileURLToPath(new URL("./app-player.html", import.meta.url)),
        playbook: fileURLToPath(new URL("./playbook.html", import.meta.url)),
      },
    },
  },
  resolve: { alias },
  server: {
    fs: { allow: [fileURLToPath(new URL("../../", import.meta.url))] },
  },
});
