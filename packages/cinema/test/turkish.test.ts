import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { cineLangs, parseCinematic } from "@pss/schema";
import { caps, checkCinematic } from "@pss/cinema";
import { planVoice, voiceLines } from "../../../scripts/cinematic-voice";
import { resolveShotList } from "../../../scripts/play-io";
import { addGlossaryColumn, glossaryRows, jsonLike, translateCopy, type Answer } from "../../../scripts/copy-translate";

// Turkish (tr) as the fourth, optional language of the cinematic pipeline. Never a Gemini call here.
const root = fileURLToPath(new URL("../../../", import.meta.url));
const read = (rel: string) => readFileSync(join(root, rel), "utf8");
const REEL = "half-space-01-sweet-spot";
// the reel frozen as it was before the brand open (fixtures/half-space-01-sweet-spot): the live reel may change
const FROZEN = `packages/cinema/test/fixtures/${REEL}`;
// its plays are recorded takes (playbook/plays/half-space/sweet-spot.json): loaded as the scripts load them
const list = resolveShotList(JSON.parse(read(`${FROZEN}/cinematic.json`))).list;
const copyText = read(`${FROZEN}/copy.json`);
const copy = JSON.parse(copyText);
/** the reel's copy as it was before translate-copy wrote its tr block */
const { tr: _tr, ...copyNoTr } = copy;
/** the glossary as it was before its tr column (the column and its note taken out) */
const glossary = read("cinematic/pitch-map/glossary.md")
  .split(/\r?\n/)
  .filter((l) => !l.startsWith("The **tr** column"))
  .map((l) => (l.startsWith("|") ? l.replace(/ [^|]*\|$/, "") : l.replace(" / tr)", ")")))
  .join("\n")
  .replace(/^(# .*)\n\n\n/, "$1\n\n");
const platforms = JSON.parse(read("docs/pm/data/platforms.json"));
const profiles = Object.fromEntries(platforms.groups.social.map((id: string) => [id, platforms.profiles[id]]));
const TR = "ğĞşŞıİçÇöÖüÜ";

/** A copy.json with a tr block: the English, Turkish letters added, so every key is there. */
const withTr = () => {
  const c = structuredClone(copy);
  const tr = (v: unknown): unknown => (typeof v === "string" ? (v ? `${v} ğı` : v) : Array.isArray(v) ? v.map(tr) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tr(x)])) : v);
  c.tr = tr(c.en);
  return c;
};

describe("the languages of a reel", () => {
  it("ka, en, ru always; tr only when copy.json has a tr block", () => {
    const { tr: _none, ...noTr } = withTr();
    expect(cineLangs(noTr)).toEqual(["ka", "en", "ru"]);
    expect(cineLangs(withTr())).toEqual(["ka", "en", "ru", "tr"]);
  });
  it("Turkish capitals: i -> İ and ı -> I; en and ru as before; ka never", () => {
    expect(caps("iyi ılık şut", "tr")).toBe("İYİ ILIK ŞUT");
    expect(caps("wing is far", "en")).toBe("WING IS FAR");
    expect(caps("фланг", "ru")).toBe("ФЛАНГ");
    expect(caps("ფლანგი", "ka")).toBe("ფლანგი");
  });
  it("the browser's SB.caps (assets/i18n.js) capitalises the same way", () => {
    const sb = (lang: string) => {
      const window: Record<string, unknown> = { SB_LANG: lang };
      runInNewContext(read("cinematic/pitch-map/assets/i18n.js"), { window });
      return window.SB as { caps: (s: string) => string };
    };
    expect(sb("tr").caps("iyi ılık")).toBe("İYİ ILIK");
    expect(sb("en").caps("iyi")).toBe("IYI");
    expect(sb("ka").caps("ფლანგი")).toBe("ფლანგი");
  });
});

describe("check-cinematic with tr", () => {
  const voiceSeconds = () => 1;
  // ru's rule word "Свободно" doesn't fit the half-space lane (rule-fit.test.ts): a words decision, apart from tr
  const check = (c: Record<string, unknown>, langs?: string[]) =>
    checkCinematic(list, { copy: c, voiceSeconds, profiles, stepMs: 250, ...(langs ? { langs } : {}) }).filter((f) => !(f.rule === "overlap" && /СВОБОДНО/.test(f.element)));
  it("a reel with no tr block passes in ka, en, ru", () => {
    expect(check(copy)).toEqual([]);
  });
  it("a tr block is checked: a key missing in tr only names tr", () => {
    const c = withTr();
    expect(check(c)).toEqual([]);
    delete c.tr.wing.screen;
    const fs = check(c);
    expect(fs).toHaveLength(1);
    expect(fs[0]).toMatchObject({ rule: "library", langs: ["tr"] });
  });
  it("--lang tr checks Turkish alone", () => {
    const c = withTr();
    delete c.tr.wing.screen;
    expect(check(c, ["en"])).toEqual([]);
    expect(check(c, ["tr"])).toHaveLength(1);
  });
});

/** The characters a TrueType font maps (cmap formats 4 and 12). */
function fontChars(buf: Buffer): Set<number> {
  const tables = buf.readUInt16BE(4);
  let off = -1;
  for (let i = 0; i < tables; i++) if (buf.toString("ascii", 12 + 16 * i, 16 + 16 * i) === "cmap") off = buf.readUInt32BE(12 + 16 * i + 8);
  const set = new Set<number>();
  for (let i = 0; i < buf.readUInt16BE(off + 2); i++) {
    const so = off + buf.readUInt32BE(off + 8 + 8 * i);
    const fmt = buf.readUInt16BE(so);
    if (fmt === 4) {
      const segX2 = buf.readUInt16BE(so + 6), ends = so + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
      for (let s = 0; s < segX2 / 2; s++) {
        const end = buf.readUInt16BE(ends + 2 * s), start = buf.readUInt16BE(starts + 2 * s), d = buf.readInt16BE(deltas + 2 * s), r = buf.readUInt16BE(ranges + 2 * s);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let g = r === 0 ? (c + d) & 0xffff : buf.readUInt16BE(ranges + 2 * s + r + 2 * (c - start));
          if (r !== 0 && g) g = (g + d) & 0xffff;
          if (g) set.add(c);
        }
      }
    } else if (fmt === 12)
      for (let k = 0; k < buf.readUInt32BE(so + 12); k++) {
        const b = so + 16 + 12 * k, a = buf.readUInt32BE(b), z = buf.readUInt32BE(b + 4);
        for (let c = a; c <= z; c++) set.add(c);
      }
  }
  return set;
}

describe("fonts", () => {
  it("every Latin face the compositions load (Exo 2: titles, captions, plates, end card) has ğ Ğ ş Ş ı İ ç Ç ö Ö ü Ü", () => {
    const dir = "cinematic/pitch-map/compositions";
    const html = [...readdirSync(join(root, dir)).filter((f) => f.endsWith(".html")).map((f) => `${dir}/${f}`), ...readdirSync(join(root, dir, "cinema")).map((f) => `${dir}/cinema/${f}`)]
      .map(read).join("\n");
    const faces = [...new Set([...html.matchAll(/font-family: "([^"]+)"; src: url\("assets\/fonts\/([^"]+)"\)/g)].filter((m) => !/Georgian/.test(m[1]!)).map((m) => m[2]!))];
    expect(faces.length).toBeGreaterThanOrEqual(5);
    for (const f of faces) {
      const have = fontChars(readFileSync(join(root, "cinematic/pitch-map/assets/fonts", f)));
      expect([...TR].filter((ch) => !have.has(ch.codePointAt(0)!)), f).toEqual([]);
    }
  });
});

describe("voice-cinematic with tr", () => {
  const parsed = parseCinematic(list);
  if (!parsed.ok) throw new Error("the reel doesn't parse");
  const voiceDir = join(root, "cinematic/pitch-map/assets/voice", REEL);
  it("adding tr records only the tr lines: the ka, en, ru takes are kept", () => {
    const c = withTr();
    const lines = voiceLines(parsed.value, c, cineLangs(c), voiceDir);
    const { record } = planVoice(lines, voiceDir);
    expect(new Set(record.map((l) => l.lang))).toEqual(new Set(["tr"]));
    expect(record).toHaveLength(7);
    expect(record.every((l) => l.file.endsWith(`${l.line}.tr.m4a`))).toBe(true);
  });
});

describe("translate-copy (Gemini mocked)", () => {
  const answerFor = (prompt: string, edit?: (a: Answer) => void): Answer => {
    const lines = JSON.parse(prompt.split("Lines (path in copy.json, kind, English):\n")[1]!.split("\n\nGlossary rows")[0]!) as { path: string; kind: string; en: string }[];
    const a: Answer = {
      lines: lines.map((l) => ({ path: l.path, text: l.kind === "screen" ? "Çok *uzak*" : l.kind === "painted" ? "Uzak" : `TR ${l.path}` })),
      glossary: glossaryRows(glossary, "tr").map((r) => ({ i: r.i, text: `tr ${r.i}` })),
      check: ["'yarı alan' or 'ara koridor'?"],
    };
    edit?.(a);
    return a;
  };
  const run = (o: { c?: Record<string, unknown>; keep?: boolean; edit?: (a: Answer) => void; g?: string } = {}) => {
    const prompts: string[] = [];
    return translateCopy({
      copy: o.c ?? structuredClone(copyNoTr), to: "tr", keep: o.keep, glossary: o.g ?? glossary, glossaryNote: "NOTE",
      ask: async (p) => (prompts.push(p), answerFor(p, o.edit)),
    }).then((r) => ({ ...r, prompts }));
  };

  it("one call: the tr block has en's keys, the glossary gets a tr column, the reel's notes and glossary go along", async () => {
    const r = await run();
    expect(r.prompts).toHaveLength(1);
    expect(r.prompts[0]).toContain("Pitch Map glossary");
    expect(r.prompts[0]).toContain("Never 'most dangerous'");
    expect(r.prompts[0]).toMatch(/numbers as words/);
    const tr = r.copy.tr as typeof copy.en;
    expect(Object.keys(r.copy)).toEqual([...Object.keys(copyNoTr), "tr"]);
    expect(Object.keys(tr)).toEqual(Object.keys(copy.en));
    expect(tr.ground.rule).toHaveLength(5);
    expect(tr.hook.sub).toBe(""); // an empty English line stays empty, unasked
    expect(tr.wing.screen).toBe("Çok *uzak*");
    expect(r.copy.ka).toEqual(copy.ka);
    expect(r.check).toEqual(["Gemini: 'yarı alan' or 'ara koridor'?"]);
    expect(r.glossary).toMatch(/^# Pitch Map glossary \(en \/ ka \/ ru \/ tr\)/);
    expect(r.glossary).toContain("| en | ka | ru | tr |");
    expect(r.glossary).toContain("| reel | en | ka | ru | tr |");
    expect(r.glossary).toContain("| half-space | ნახევარსივრცე | Полуфланг (never полупространство: analysts' jargon) | tr ");
    expect(r.glossary).toContain("NOTE");
  });

  it("the glossary is written once: with a tr column it is only read", async () => {
    const once = (await run()).glossary!;
    expect(glossaryRows(once, "tr")).toEqual([]);
    const r = await run({ g: once });
    expect(r.glossary).toBeUndefined();
    expect(r.prompts[0]).not.toContain("Glossary rows");
  });

  it("check by hand: a missing line, a wrong star count, digits in a voice line", async () => {
    const r = await run({
      edit: (a) => {
        a.lines = a.lines!.filter((l) => l.path !== "rule.label");
        a.lines!.find((l) => l.path === "half.screen")!.text = "Tam yerinde";
        a.lines!.find((l) => l.path === "where.voice")!.text = "Burası 14 numara.";
      },
    });
    expect(r.check).toContain("rule.label: no tr line in the answer");
    expect(r.check).toContain("half.screen: 0 starred word(s), wants 1");
    expect(r.check).toContain("where.voice: digits in a voice line (say numbers as words)");
  });

  it("--keep sends and fills only the lines tr lacks", async () => {
    const c = (await run()).copy as Record<string, Record<string, Record<string, string>>>;
    c.tr!.wing!.voice = "";
    delete c.tr!.centre!.screen;
    c.tr!.half!.voice = "Benim satırım";
    const r = await run({ c, keep: true, g: (await run()).glossary });
    const sent = JSON.parse(r.prompts[0]!.split("Lines (path in copy.json, kind, English):\n")[1]!) as { path: string }[];
    expect(sent.map((l) => l.path)).toEqual(["wing.voice", "centre.screen"]);
    const tr = r.copy.tr as Record<string, Record<string, string>>;
    expect(tr.wing!.voice).toBe("TR wing.voice");
    expect(tr.half!.voice).toBe("Benim satırım");
    expect(Object.keys(tr.centre!)).toEqual(Object.keys(copy.en.centre)); // the key order is en's
  });

  it("copy.json is written in its own style: line ends and last newline kept", () => {
    expect(jsonLike(copyText, JSON.parse(copyText))).toBe(copyText);
    expect(jsonLike("{\n}\n", { a: 1 })).toBe('{\n  "a": 1\n}\n');
  });

  it("a glossary table without an en column is left alone", () => {
    const md = "# G (en / ka)\n\n| a | b |\n|---|---|\n| x | y |\n\n| en | ka |\n|---|---|\n| wing | ფლანგი |\n";
    expect(addGlossaryColumn(md, "tr", () => "kanat", "N")).toBe("# G (en / ka / tr)\n\nN\n\n| a | b |\n|---|---|\n| x | y |\n\n| en | ka | tr |\n|---|---|---|\n| wing | ფლანგი | kanat |\n");
  });
});
