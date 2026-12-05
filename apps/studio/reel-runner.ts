/**
 * The Reels page's back end (E318): a Vite dev-server plugin, so it exists only while the Studio
 * runs on this computer (`pnpm studio`, localhost). It lists the app's lessons, takes an uploaded
 * lesson file, and runs scripts/create.mjs (voices, MP4s, the app's files), streaming its output.
 * The Gemini key stays in this machine's environment; nothing here sends or shows it.
 */
import { spawn, type ChildProcess } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join, relative, resolve, sep } from "node:path";
import type { Plugin } from "vite";

const LANGS = ["ka", "en", "ru"] as const;
/** The voices offered on the page (Gemini prebuilt voices; Achird is the one Ricco chose). */
export const VOICES = [
  "Achird",
  "Sulafat",
  "Puck",
  "Sadachbia",
  "Kore",
  "Charon",
  "Aoede",
  "Iapetus",
];

interface LessonInfo {
  path: string;
  id: string;
  title: Record<string, string>;
  beats: number;
  reels: string[];
}

const readBody = (req: IncomingMessage) =>
  new Promise<string>((ok, fail) => {
    let s = "";
    req.on("data", (c: Buffer) => {
      s += c.toString("utf8");
      if (s.length > 5_000_000) fail(new Error("too big"));
    });
    req.on("end", () => ok(s));
    req.on("error", fail);
  });
const json = (res: ServerResponse, code: number, data: unknown) => {
  res.statusCode = code;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(data));
};

export function reelRunner(root: string): Plugin {
  const seed = join(root, "vendor/steadyball/supabase/seed/content");
  const uploads = join(root, "lessons-in");
  const out = join(root, "out");
  let job: ChildProcess | null = null;

  /** A lesson file that has a story to film, with what's been made from it already. */
  const info = (path: string): LessonInfo | null => {
    try {
      const l = JSON.parse(readFileSync(path, "utf8")) as {
        id?: string;
        title?: Record<string, string>;
        steps?: { story?: unknown[] }[];
      };
      const story = l.steps?.find((s) => Array.isArray(s.story))?.story;
      if (!l.id || !story) return null;
      const dir = join(out, l.id);
      const reels = existsSync(dir)
        ? readdirSync(dir).filter(
            (f) => f.endsWith(".mp4") && !f.startsWith("."),
          )
        : [];
      return {
        path: relative(root, path).split(sep).join("/"),
        id: l.id,
        title: l.title ?? {},
        beats: story.length,
        reels,
      };
    } catch {
      return null;
    }
  };
  const lessons = (): LessonInfo[] => {
    const files = [
      ...(existsSync(seed)
        ? readdirSync(seed).flatMap((d) => {
            const f = join(seed, d, `${d}.json`);
            return existsSync(f) ? [f] : [];
          })
        : []),
      ...(existsSync(uploads)
        ? readdirSync(uploads)
            .filter((f) => f.endsWith(".json"))
            .map((f) => join(uploads, f))
        : []),
    ];
    return files.flatMap((f) => info(f) ?? []);
  };
  /** Only lesson files from the app's seed or the upload folder can be filmed. */
  const allowed = (rel: string) => {
    const p = resolve(root, rel);
    return (p.startsWith(seed + sep) || p.startsWith(uploads + sep)) &&
      p.endsWith(".json") &&
      existsSync(p)
      ? p
      : null;
  };

  return {
    name: "steadyball-reel-runner",
    configureServer(server) {
      server.middlewares.use("/api/reels", (req, res) => {
        void (async () => {
          const url = new URL(req.url ?? "/", "http://localhost");
          if (req.method === "GET" && url.pathname === "/lessons") {
            return json(res, 200, {
              lessons: lessons(),
              voices: VOICES,
              busy: job !== null,
              out,
            });
          }
          if (req.method === "POST" && url.pathname === "/upload") {
            const raw = JSON.parse(await readBody(req)) as { id?: unknown };
            if (typeof raw.id !== "string" || !/^[a-z0-9-]{1,80}$/.test(raw.id))
              return json(res, 400, { error: "not a lesson (no id)" });
            mkdirSync(uploads, { recursive: true });
            const f = join(uploads, `${raw.id}.json`);
            writeFileSync(f, JSON.stringify(raw, null, 2) + "\n");
            const i = info(f);
            return i
              ? json(res, 200, i)
              : json(res, 400, { error: "this lesson has no story to film" });
          }
          if (req.method === "POST" && url.pathname === "/create") {
            if (job) return json(res, 409, { error: "already making a reel" });
            const body = JSON.parse(await readBody(req)) as {
              path?: string;
              langs?: string[];
              voice?: string;
            };
            const lesson =
              typeof body.path === "string" ? allowed(body.path) : null;
            const langs = (body.langs ?? []).filter(
              (l): l is (typeof LANGS)[number] =>
                (LANGS as readonly string[]).includes(l),
            );
            const voice = VOICES.includes(body.voice ?? "")
              ? body.voice!
              : VOICES[0]!;
            if (!lesson) return json(res, 400, { error: "unknown lesson" });
            if (!langs.length)
              return json(res, 400, { error: "pick at least one language" });
            res.statusCode = 200;
            res.setHeader("content-type", "text/plain; charset=utf-8");
            res.setHeader("cache-control", "no-store");
            const p = spawn(
              process.execPath,
              [
                join(root, "scripts/create.mjs"),
                lesson,
                "--lang",
                langs.join(","),
                "--voice",
                voice,
              ],
              { cwd: root, stdio: ["ignore", "pipe", "pipe"] },
            );
            job = p;
            // Remotion redraws its progress with \r: keep the latest state of each line only
            const pass = (c: Buffer) =>
              res.write(c.toString("utf8").replace(/\r(?!\n)/g, "\n"));
            p.stdout.on("data", pass);
            p.stderr.on("data", pass);
            p.on("close", () => {
              job = null;
              res.end();
            });
            res.on("close", () => {
              if (job === p && !res.writableEnded) p.kill();
            });
            return;
          }
          if (req.method === "POST" && url.pathname === "/open") {
            const body = JSON.parse(await readBody(req)) as { id?: string };
            const dir =
              typeof body.id === "string" && /^[a-z0-9-]{1,80}$/.test(body.id)
                ? join(out, body.id)
                : null;
            if (!dir || !existsSync(dir))
              return json(res, 404, { error: "nothing made yet" });
            const opener =
              process.platform === "win32"
                ? "explorer"
                : process.platform === "darwin"
                  ? "open"
                  : "xdg-open";
            spawn(opener, [dir], { detached: true, stdio: "ignore" }).unref();
            return json(res, 200, { ok: true });
          }
          json(res, 404, { error: "no such action" });
        })().catch((e: unknown) => {
          if (!res.headersSent)
            json(res, 500, {
              error: e instanceof Error ? e.message : String(e),
            });
          else res.end();
        });
      });
    },
  };
}
