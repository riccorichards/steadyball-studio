/**
 * The parts of the app this page uses. The app has its own type check in its own repo; here only
 * the edges are typed, so the Studio doesn't need React Native's types.
 */
declare module "react-native" {
  import type { ComponentType, ReactNode } from "react";
  export const View: ComponentType<{ style?: unknown; children?: ReactNode }>;
  export const StyleSheet: { create<T extends Record<string, unknown>>(styles: T): T };
}
declare module "react-native-gesture-handler" {
  import type { ComponentType, ReactNode } from "react";
  export const GestureHandlerRootView: ComponentType<{ style?: unknown; children?: ReactNode }>;
}
declare module "react-native-safe-area-context" {
  import type { ComponentType, ReactNode } from "react";
  export const SafeAreaProvider: ComponentType<{ children?: ReactNode }>;
}
declare module "@shopify/react-native-skia" {
  export interface SkTypeface {
    readonly __typename__: "Typeface";
  }
  export const Skia: {
    Data: { fromBytes(bytes: Uint8Array): unknown };
    Typeface: { MakeFreeTypeFaceFromData(data: unknown): SkTypeface | null };
    FontMgr: { System(): unknown };
  };
}
declare module "@shopify/react-native-skia/lib/module/web" {
  export function LoadSkiaWeb(opts?: { locateFile?: (file: string) => string }): Promise<void>;
}
declare module "*.ttf" {
  const url: string;
  export default url;
}
declare module "@steadyball/app/challenge/ChallengeRunner.tsx" {
  import type { ComponentType } from "react";
  export const ChallengeRunner: ComponentType<{ challenge: unknown; place: { kind: "preview" }; onDone: () => void }>;
}
declare module "@steadyball/app/i18n.tsx" {
  import type { ComponentType, ReactNode } from "react";
  export const LanguageProvider: ComponentType<{ children: ReactNode }>;
  export function useI18n(): { t: (key: string) => string };
}
declare module "@steadyball/app/prefs.tsx" {
  import type { ComponentType, ReactNode } from "react";
  export const PrefsProvider: ComponentType<{ children: ReactNode }>;
}
declare module "@steadyball/app/theme.ts" {
  export const colors: Record<string, string>;
  export const space: (n: number) => number;
}
declare module "@steadyball/app/ui/Button.tsx" {
  import type { ComponentType } from "react";
  export const Button: ComponentType<{ label: string; onPress: () => void }>;
}
declare module "@steadyball/server/public.ts" {
  import type { Challenge } from "@steadyball/content";
  export function publicChallenge(c: Challenge): unknown;
}
declare module "@steadyball/server/admin/preview.ts" {
  import type { Challenge } from "@steadyball/content";
  export function previewResult(c: Challenge, answer: unknown, attemptNo: number, now: Date): { result: "correct" | "almost" | "wrong"; textKey: string };
}
