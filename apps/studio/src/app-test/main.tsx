import { createRoot } from "react-dom/client";
import { LoadSkiaWeb } from "@shopify/react-native-skia/lib/module/web";
import canvasKitWasm from "canvaskit-wasm/bin/full/canvaskit.wasm?url";
import { ChallengeSchema } from "@steadyball/content";
import { APP_FONTS, CANVAS_BOLD, CANVAS_BOLD_ITALIC } from "./fonts";
import { startTest, tell, type PlayMessage } from "./session-state";

/**
 * The test phone (docs/decisions.md D24): the app's own puzzle screen. The Studio opens this page
 * in a frame of a phone's size and sends it the puzzle; every try goes back to the Studio.
 */
const root = createRoot(document.getElementById("root")!);

const say = (text: string): void => {
  root.render(<p style={{ margin: "auto", padding: 24, font: "600 15px/1.5 system-ui, sans-serif", color: "#4b3f72", textAlign: "center" }}>{text}</p>);
};

async function boot() {
  say("Opening the app…");
  // Skia's modules read CanvasKit while they load, so it comes first and the app after it.
  await LoadSkiaWeb({ locateFile: () => canvasKitWasm });
  const [{ Skia }, bold, boldItalic] = await Promise.all([
    import("@shopify/react-native-skia"),
    fetch(CANVAS_BOLD).then((r) => r.arrayBuffer()),
    fetch(CANVAS_BOLD_ITALIC).then((r) => r.arrayBuffer()),
    // A font that can't load falls back to the system's, as on the phone.
    ...APP_FONTS.map(([name, url]) =>
      new FontFace(name, `url(${url})`).load().then(
        (f) => void document.fonts.add(f),
        () => undefined,
      ),
    ),
  ]);
  // Shirt numbers use the phone's system font: Roboto, as on Android. A browser has no list of them.
  const face = (data: ArrayBuffer) => Skia.Typeface.MakeFreeTypeFaceFromData(Skia.Data.fromBytes(new Uint8Array(data)))!;
  const upright = face(bold);
  const italic = face(boldItalic);
  Skia.FontMgr.System = () => ({
    __typename__: "FontMgr",
    dispose: () => undefined,
    countFamilies: () => 1,
    getFamilyName: () => "sans-serif",
    matchFamilyStyle: (_name: string, style?: { slant?: number }) => (style?.slant ? italic : upright),
  });

  const { TestPhone } = await import("./TestPhone");
  window.addEventListener("message", (e: MessageEvent<PlayMessage>) => {
    if (e.origin !== location.origin || e.data?.type !== "steadyball:play") return;
    const parsed = ChallengeSchema.safeParse(e.data.challenge);
    if (!parsed.success) {
      const i = parsed.error.issues[0];
      say(`The app can't open this puzzle: ${i ? `${i.path.join(".") || "file"}: ${i.message}` : "unknown format"}`);
      return;
    }
    startTest(parsed.data, e.data);
    // A new key starts everything again: the language, the intro and the tries.
    root.render(<TestPhone key={`${e.data.run}-${e.data.lang}-${performance.now()}`} challenge={parsed.data} />);
  });
  tell({ type: "steadyball:ready" });
}

boot().catch((e: unknown) => {
  say(`The app couldn't start: ${e instanceof Error ? e.message : String(e)}`);
});
