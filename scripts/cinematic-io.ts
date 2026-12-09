// Shared by check-cinematic and render-cinematic: a shot list, its copy.json and its measured voice.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("..", import.meta.url));

/** The HyperFrames project of a series: cinematic/<series>/ (assets, compositions, renders). */
export const projectOf = (series: string) => join(root, "cinematic", series);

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

export function loadCinematic(file: string) {
  const path = resolve(file);
  const raw = JSON.parse(readFileSync(path, "utf8")) as { id?: string; series?: string; copy?: string };
  const dir = dirname(path);
  const copyPath = join(dir, raw.copy ?? "copy.json");
  const copy = existsSync(copyPath) ? (JSON.parse(readFileSync(copyPath, "utf8")) as Record<string, unknown>) : {};
  const project = projectOf(raw.series ?? "pitch-map");
  const voiceFile = (line: string, lang: string) => join(project, "assets/voice", raw.id ?? "", `${line}.${lang}.m4a`);
  return { path, raw, dir, copy, project, voiceFile, voiceSeconds: (line: string, lang: string) => mediaSeconds(voiceFile(line, lang)) };
}
