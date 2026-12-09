import { defineConfig } from "tsup";

// The browser bundle the HyperFrames compositions load: one IIFE on window.Cinema, no imports.
export default defineConfig({
  entry: { cinema: "src/browser.ts" },
  format: ["iife"],
  outDir: "../../cinematic/pitch-map/assets",
  outExtension: () => ({ js: ".js" }),
  noExternal: [/.*/],
  platform: "browser",
  target: "es2020",
  clean: false,
  dts: false,
  minify: false,
  banner: { js: "// GENERATED from packages/cinema (pnpm --filter @pss/cinema bundle). Edit packages/cinema/src, not this file." },
});
