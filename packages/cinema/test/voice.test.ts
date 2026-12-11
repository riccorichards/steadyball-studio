import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseCinematic } from "@pss/schema";
import { lineHash, planVoice, readTakes, recordVoice, voiceLines, type VoiceDeps } from "../../../scripts/cinematic-voice";
import { LIVELY } from "../../../scripts/gemini-tts";

// pnpm voice-cinematic / make-cinematic: never a Gemini call here; the take, the aligner and ffmpeg are mocks.
const root = fileURLToPath(new URL("../../../", import.meta.url));
const REEL = "pitch-map-03-lanes-attack";
const read = (rel: string) => JSON.parse(readFileSync(join(root, rel), "utf8"));
const parsed = parseCinematic(read(`reels/${REEL}/cinematic.json`));
if (!parsed.ok) throw new Error("reel 3 doesn't parse");
const list = parsed.value;
const copy = read(`reels/${REEL}/copy.json`);
const voiceDir = join(root, "cinematic/pitch-map/assets/voice", REEL);
const LANGS = ["ka", "en", "ru"];

const noCall: VoiceDeps = {
  speak: () => Promise.reject(new Error("a paid call")),
  align: () => { throw new Error("align"); },
  cut: () => { throw new Error("cut"); },
};
const temps: string[] = [];
afterEach(() => temps.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));
const temp = () => {
  const d = mkdtempSync(join(tmpdir(), "voice-cinematic-"));
  temps.push(d);
  return d;
};

describe("voice-cinematic: reel 3's existing takes", () => {
  it("every voice line of the shot list, per language, from copy.json", () => {
    const lines = voiceLines(list, copy, LANGS, voiceDir);
    expect(lines).toHaveLength(21); // 7 lines x 3 languages
    expect(lines.find((l) => l.line === "hook" && l.lang === "en")!.text).toBe(copy.en.hook.voice);
    expect(lines.every((l) => existsSync(l.file))).toBe(true);
  });
  it("a re-run with no word changed records nothing (no paid call)", async () => {
    const { record, kept } = planVoice(voiceLines(list, copy, LANGS, voiceDir), voiceDir);
    expect(record).toEqual([]);
    expect(kept).toHaveLength(21);
    await expect(recordVoice(record, { reel: REEL, voiceDir: temp(), masterDir: temp(), deps: noCall })).resolves.toEqual({ written: [], missed: [] });
  });
  it("a changed line is recorded again, in its language only", () => {
    const c = structuredClone(copy);
    c.en.widths.voice = "Not the same width. The centre is widest.";
    const { record } = planVoice(voiceLines(list, c, LANGS, voiceDir), voiceDir);
    expect(record.map((l) => `${l.line}.${l.lang}`)).toEqual(["widths.en"]);
  });
  it("--force records every line", () => {
    expect(planVoice(voiceLines(list, copy, LANGS, voiceDir), voiceDir, { force: true }).record).toHaveLength(21);
  });
});

describe("voice-cinematic: recording (mocked)", () => {
  it("one take per language of the changed lines, cut into the files render-cinematic reads, hashes saved", async () => {
    const dir = temp();
    cpSync(voiceDir, dir, { recursive: true });
    const c = structuredClone(copy);
    c.en.widths.voice = "Not the same width. The centre is widest.";
    c.ru.ask.voice = "Где ты играешь?";
    rmSync(join(dir, "rule.ka.m4a")); // a missing file is recorded again
    const lines = voiceLines(list, c, LANGS, dir);
    const { record } = planVoice(lines, dir);
    expect(record.map((l) => `${l.line}.${l.lang}`).sort()).toEqual(["ask.ru", "rule.ka", "widths.en"]);

    const deps: VoiceDeps = {
      speak: vi.fn(async (script: string) => Buffer.from(script)),
      align: vi.fn((_wav: string, _lang: string, texts: string[]) => texts.map((_, k) => ({ startMs: k * 1000, endMs: k * 1000 + 900, keyMs: null }))),
      cut: vi.fn((_m: string, _c, dest: string) => writeFileSync(dest, "m4a")),
    };
    const { written, missed } = await recordVoice(record, { reel: REEL, voiceDir: dir, masterDir: temp(), deps });
    expect(missed).toEqual([]);
    expect(deps.speak).toHaveBeenCalledTimes(3); // one take per language
    expect(deps.speak).toHaveBeenCalledWith("Not the same width. The centre is widest.", LIVELY); // no style, no mood: the lively coach
    expect(written.map((l) => l.file).sort()).toEqual([join(dir, "ask.ru.m4a"), join(dir, "rule.ka.m4a"), join(dir, "widths.en.m4a")].sort());
    expect(readFileSync(join(dir, "widths.en.m4a"), "utf8")).toBe("m4a");
    expect(readTakes(dir)["widths.en"]).toBe(lineHash("Not the same width. The centre is widest.", LIVELY));
    expect(planVoice(lines, dir).record).toEqual([]); // the next run: nothing to pay for
  });
  it("a line the aligner can't find keeps its old hash (recorded again next time)", async () => {
    const dir = temp();
    cpSync(voiceDir, dir, { recursive: true });
    const c = structuredClone(copy);
    c.en.hook.voice = "Stay wide!";
    const lines = voiceLines(list, c, LANGS, dir);
    const deps: VoiceDeps = { speak: async () => Buffer.from(""), align: () => [null], cut: () => {} };
    const { missed } = await recordVoice(planVoice(lines, dir).record, { reel: REEL, voiceDir: dir, masterDir: temp(), deps });
    expect(missed.map((l) => `${l.line}.${l.lang}`)).toEqual(["hook.en"]);
    expect(planVoice(lines, dir).record.map((l) => `${l.line}.${l.lang}`)).toEqual(["hook.en"]);
  });
});
