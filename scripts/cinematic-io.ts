// Shared by check-cinematic and render-cinematic: a shot list, its copy.json and its measured voice.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { SERIES } from "../packages/cinema/src/page";
import { CHECK_STEP_MS, checkCinematic, type BrandFace, type FaceMeasure } from "../packages/cinema/src/index";
import { cineLangs, type CineLang } from "../packages/schema/src/index";
import { profilesFor, textWidth, type PlatformsFile } from "../packages/reels/src/safe-area";
import { readFont, type FontMetrics } from "./font-metrics";
import { PLAYS_DIR, resolveShotList } from "./play-io";

export const root = fileURLToPath(new URL("..", import.meta.url));

/** The HyperFrames project of a series: cinematic/<SERIES[series].project>/ (assets, compositions, renders). */
export const projectOf = (series: string) => join(root, "cinematic", SERIES[series]?.project ?? series);

const lengths = new Map<string, number | undefined>();
/** A media file's length in seconds (ffprobe), or undefined when it doesn't exist. */
export function mediaSeconds(file: string): number | undefined {
  if (lengths.has(file)) return lengths.get(file);
  let s: number | undefined;
  if (existsSync(file)) {
    const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" });
    const n = Number(r.stdout.trim());
    s = r.status === 0 && Number.isFinite(n) ? n : undefined;
  }
  lengths.set(file, s);
  return s;
}

/** Forget the measured lengths (after new voice takes were written). */
export const forgetLengths = () => lengths.clear();

export function loadCinematic(file: string) {
  const path = resolve(file);
  // recorded takes ("play": "<topic>/<name>#<take>") inlined as defs: every step sees plain plays
  // (a test shot list's own plays first: plays/<topic>/<name>.json next to it)
  const dir = dirname(path);
  const { list: raw, problems: playProblems } = resolveShotList(JSON.parse(readFileSync(path, "utf8")) as { id?: string; series?: string; copy?: string }, [join(dir, "plays"), PLAYS_DIR]);
  const copyPath = join(dir, raw.copy ?? "copy.json");
  const copy = existsSync(copyPath) ? (JSON.parse(readFileSync(copyPath, "utf8")) as Record<string, unknown>) : {};
  const project = projectOf(raw.series ?? "pitch-map");
  const voiceDir = join(project, "assets/voice", raw.id ?? "");
  const voiceFile = (line: string, lang: string) => join(voiceDir, `${line}.${lang}.m4a`);
  /** the reel's languages: ka, en, ru, and tr when copy.json has a tr block */
  const langs: CineLang[] = cineLangs(copy);
  return { path, raw, playProblems, dir, copy, langs, project, voiceDir, voiceFile, voiceSeconds: (line: string, lang: string) => mediaSeconds(voiceFile(line, lang)) };
}

/** The safe-area profiles of a target (social, tiktok, reels, shorts): docs/pm/data/platforms.json. */
export function profilesOf(target = "social") {
  const platforms = JSON.parse(readFileSync(join(root, "docs/pm/data/platforms.json"), "utf8")) as PlatformsFile;
  try {
    return profilesFor(platforms, target);
  } catch (e) {
    throw new Error(`${(e as Error).message}. Targets: ${[...Object.keys(platforms.groups), ...Object.keys(platforms.profiles)].join(", ")}`);
  }
}

/** A plate's text width as the scene draws it (scene.ts makeTag): Exo 2 ExtraBold Italic with 1 px
 *  letter-spacing, or Noto Sans Georgian ExtraBold for ka; the real fonts of the series' project. */
export function plateWidthOf(project: string) {
  const fonts = new Map<string, FontMetrics>();
  const font = (f: string) => fonts.get(f) ?? fonts.set(f, readFont(join(project, "assets/fonts", f))).get(f)!;
  return (text: string, size: number, lang: string) =>
    lang === "ka" ? font("NotoSansGeorgian_800ExtraBold.ttf").width(text, size) : font("Exo2_800ExtraBold_Italic.ttf").width(text, size, 1);
}

/** The open card's and corner logo's text widths (packages/cinema/src/brand.ts) with the fonts
 *  open.html and corner.html draw them in (no kerning: a few px). */
export function brandWidthOf(project: string): FaceMeasure {
  const fonts = new Map<string, FontMetrics>();
  const font = (f: string) => fonts.get(f) ?? fonts.set(f, readFont(join(project, "assets/fonts", f))).get(f)!;
  const FILE: Record<BrandFace, [string, string]> = {
    display: ["Exo2_900Black_Italic.ttf", "NotoSansGeorgianSemiCondensed-Black.ttf"],
    word: ["Exo2_900Black.ttf", "Exo2_900Black.ttf"],
    body: ["Exo2_700Bold.ttf", "NotoSansGeorgian_700Bold.ttf"],
    chip: ["Exo2_800ExtraBold_Italic.ttf", "NotoSansGeorgian_800ExtraBold.ttf"],
  };
  return (face, text, px, lang) => font(FILE[face][lang === "ka" ? 1 : 0]).width(text, px);
}

/** pnpm check-cinematic's findings for a loaded shot list (default: in every language its copy carries). */
export function checkLoaded(
  io: ReturnType<typeof loadCinematic>,
  o: { target?: string; langs?: string[]; stepMs?: number; voiceSeconds?: (line: string, lang: string) => number | undefined } = {},
) {
  const plays = io.playProblems.map((message) => ({ rule: "library" as const, where: "file", element: "recorded play", message }));
  return [...plays, ...checkCinematic(io.raw, {
    copy: io.copy, voiceSeconds: o.voiceSeconds ?? io.voiceSeconds, profiles: profilesOf(o.target), textWidth: (t, px) => textWidth(t, px), plateWidth: plateWidthOf(io.project), brandWidth: brandWidthOf(io.project),
    ...(o.langs ? { langs: o.langs } : {}), stepMs: o.stepMs ?? CHECK_STEP_MS,
  })];
}

/**
 * make-cinematic's check before any paid call: check-cinematic's own check (the same languages, step
 * and measures), with a missing voice file counted as 0 s and the voice rule left for after the takes.
 * Anything else check-cinematic finds, this finds, and only that.
 */
export function preCheck(io: ReturnType<typeof loadCinematic>, target = "social") {
  return checkLoaded(io, { target, voiceSeconds: (l, lang) => io.voiceSeconds(l, lang) ?? 0 }).filter((f) => f.rule !== "voice");
}
