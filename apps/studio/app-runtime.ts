import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { transformWithEsbuild, type Plugin } from "vite";

/**
 * The app's own puzzle screen inside the Studio (docs/decisions.md D24). `app-player.html` runs
 * `ChallengeRunner` from the app repo (vendor/steadyball), unchanged, in the browser: React Native
 * through react-native-web, Skia through CanvasKit, and the server's preview scoring. Only the
 * phone's own services (storage, sound, vibration) and the network are replaced, by src/app-test/shims.
 */
const slash = (p: string) => p.replace(/\\/g, "/");

/** App files that talk to the network, and what stands in for them. */
const APP_SHIMS: Record<string, string> = {
  "src/api.ts": "api.ts",
  "src/telemetry.ts": "telemetry.ts",
  "src/preview/session.ts": "session.ts",
  "src/progress/OutOfEnergy.tsx": "OutOfEnergy.tsx",
};

/** Expo modules that need a phone. */
const EXPO_SHIMS: Record<string, string> = {
  "@react-native-async-storage/async-storage": "async-storage.ts",
  "expo-audio": "expo-audio.ts",
  "expo-constants": "expo-constants.ts",
  "expo-haptics": "expo-haptics.ts",
  "expo-localization": "expo-localization.ts",
};

/** One copy of each, from apps/studio: the app's folder in vendor/ has no node_modules of its own. */
const SHARED = [
  "react",
  "react-dom",
  "react-native-gesture-handler",
  "react-native-reanimated",
  "react-native-safe-area-context",
  "react-native-web",
  "react-native-worklets",
  "@shopify/react-native-skia",
  "zod",
];

const WEB_FIRST = [".web.tsx", ".web.ts", ".web.jsx", ".web.js", ".mjs", ".js", ".mts", ".ts", ".jsx", ".tsx", ".json"];

export function appRuntime(root: string): Plugin {
  const app = slash(join(root, "vendor/steadyball/apps/mobile/"));
  const packages = slash(join(root, "vendor/steadyball/packages/"));
  const shims = slash(join(root, "apps/studio/src/app-test/shims/"));
  if (!existsSync(`${app}src/challenge/ChallengeRunner.tsx`)) {
    throw new Error("The app's code is missing (vendor/steadyball). Run: git submodule update --init");
  }
  const steadyball = readdirSync(packages)
    .filter((n) => existsSync(`${packages}${n}/src/index.ts`))
    .map((n) => ({ find: new RegExp(`^@steadyball/${n}$`), replacement: `${packages}${n}/src/index.ts` }));

  return {
    name: "steadyball-app-runtime",
    enforce: "pre",
    config: () => ({
      resolve: {
        alias: [
          // Skia looks for React Native's picture registry, which react-native-web keeps elsewhere.
          { find: "react-native/Libraries/Image/AssetRegistry", replacement: `${shims}asset-registry.ts` },
          { find: /^react-native$/, replacement: "react-native-web" },
          ...Object.entries(EXPO_SHIMS).map(([find, file]) => ({ find, replacement: shims + file })),
          // The app's own screens and the server's scoring, with their types in src/app-test/app-modules.d.ts.
          { find: /^@steadyball\/app\//, replacement: `${app}src/` },
          { find: /^@steadyball\/server\//, replacement: `${packages}server/src/` },
          ...steadyball,
        ],
        dedupe: SHARED,
        extensions: WEB_FIRST,
      },
      optimizeDeps: {
        include: SHARED.filter((d) => d !== "zod").concat("@shopify/react-native-skia/lib/module/web", "react/jsx-runtime", "react/jsx-dev-runtime"),
        esbuildOptions: {
          resolveExtensions: WEB_FIRST,
          loader: { ".js": "jsx" },
        },
      },
      assetsInclude: ["**/*.ttf"],
      // The app's tsconfig extends Expo's, which isn't installed here: `transform` below reads the
      // app's TypeScript with the options that matter instead.
      esbuild: { exclude: [/\.js$/, /vendor[\\/]steadyball[\\/]apps[\\/]mobile[\\/]/] },
    }),
    transform(code, id) {
      const file = slash(id).split("?")[0]!;
      if (!file.startsWith(app) || !/\.tsx?$/.test(file)) return null;
      return transformWithEsbuild(code, file, {
        jsx: "automatic",
        target: "es2022",
        tsconfigRaw: '{"compilerOptions":{"verbatimModuleSyntax":true,"useDefineForClassFields":true}}',
      });
    },
    async resolveId(source, importer, options) {
      if (!importer || !source.startsWith(".") || !slash(importer).startsWith(app)) return null;
      const r = await this.resolve(source, importer, { ...options, skipSelf: true });
      const file = r && slash(r.id).split("?")[0]!;
      const shim = file?.startsWith(app) ? APP_SHIMS[file.slice(app.length)] : undefined;
      return shim ? shims + shim : r;
    },
  };
}

/** The app's worklets (`useDerivedValue`, …) need this Babel plugin, as in the app's own build. */
export const workletsPlugin = "react-native-worklets/plugin";
