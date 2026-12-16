/**
 * The Playbook page's back end (docs/pm/specs/playbook-recorder.md): a Vite dev-server plugin, like
 * the Team page's. Local only.
 *   GET  /api/playbook/list            the play names under playbook/plays/ ("half-space/sweet-spot")
 *   GET  /api/playbook/file?name=…     one play file
 *   POST /api/playbook/save?name=…     writes playbook/plays/<name>.json, then runs pnpm check-play on
 *                                      it and returns { path, ok, findings } (its --json output). A
 *                                      play equal to the file on disk (whatever the key order) is
 *                                      not rewritten, so an unedited old file stays byte for byte.
 * Reel director phase 4 (docs/pm/specs/reel-director.md):
 *   GET  /api/playbook/reels           the reel ids (the folders under reels/)
 *   GET  /api/playbook/director?id=…   reels/<id>/director.json (404 when there is none yet)
 *   POST /api/playbook/director?id=…   writes it (not when equal to the file on disk), then runs
 *                                      pnpm check-director on it: { path, ok, findings }
 * Reel director phase 5:
 *   POST /api/playbook/draft?id=…      "Make draft reel": pnpm draft-reel reels/<id>/director.json, then
 *                                      check-cinematic on the draft, then render-cinematic … en --draft.
 *                                      Streams plain text: "## <step>" lines, the scripts' output, and a
 *                                      last "@@result <json>" line { ok, check, cinematic, video, error }.
 *   GET  /api/playbook/video?id=…      a draft's MP4 (<id>-draft-en.mp4 under the series' renders/cinematic/)
 */
import { spawn, spawnSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { Plugin } from "vite";
import { samePlay } from "../../packages/studio/src/playEdit";
import { SERIES } from "../../packages/cinema/src/page";

const NAME = /^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*$/;
const REEL = /^[a-z0-9][a-z0-9-]*$/;

/** Run a check script with --json on a repo file: its { ok, findings }, or the crash as one finding. */
function runCheck(base: string, script: string, rel: string, crash: object): unknown {
  const r = spawnSync(process.execPath, ["--import", "tsx", "--conditions=source", join(base, script), rel, "--json"], { cwd: base, encoding: "utf8" });
  try {
    return JSON.parse(r.stdout);
  } catch {
    return { ok: false, findings: [{ ...crash, message: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim().slice(-800) }] };
  }
}
/** Write JSON unless the file on disk is the same (whatever the key order), so an unedited file stays byte for byte. */
function writeIfChanged(file: string, value: unknown) {
  let old: unknown;
  try {
    old = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined;
  } catch {
    old = undefined; // a broken file on disk is replaced
  }
  if (old !== undefined && samePlay(old, value)) return;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

/** Run a repo script (tsx) and stream its output into `write`; resolves with its exit code and its stdout. */
function runScript(base: string, script: string, args: string[], write: (s: string) => void, jobs: Set<ReturnType<typeof spawn>>): Promise<{ code: number; out: string }> {
  return new Promise((ok) => {
    const p = spawn(process.execPath, ["--import", "tsx", "--conditions=source", join(base, script), ...args], { cwd: base, stdio: ["ignore", "pipe", "pipe"] });
    jobs.add(p);
    let out = "";
    // progress bars redraw with \r: keep each state as a line
    const pass = (c: Buffer) => write(c.toString("utf8").replace(/\r(?!\n)/g, "\n"));
    p.stdout.on("data", (c: Buffer) => ((out += c.toString("utf8")), pass(c)));
    p.stderr.on("data", pass);
    p.on("close", (code) => (jobs.delete(p), ok({ code: code ?? 1, out })));
    p.on("error", (e) => (jobs.delete(p), write(`${e.message}\n`), ok({ code: 1, out })));
  });
}
/** The MP4 a draft render writes: cinematic/<project>/renders/cinematic/<draft id>-en.mp4. */
const draftVideo = (base: string, draftId: string, series = "pitch-map") => join(base, "cinematic", SERIES[series]?.project ?? "pitch-map", "renders", "cinematic", `${draftId}-en.mp4`);

export function playbookApi(root: string): Plugin {
  const base = resolve(root);
  const jobs = new Set<ReturnType<typeof spawn>>();
  const dir = join(base, "playbook", "plays");
  const fileOf = (name: string) => join(dir, `${name}.json`);
  return {
    name: "playbook-api",
    configureServer(server) {
      server.middlewares.use("/api/playbook", (req, res) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        const send = (code: number, body: unknown) => {
          res.statusCode = code;
          res.setHeader("content-type", typeof body === "string" ? "text/plain; charset=utf-8" : "application/json");
          res.end(typeof body === "string" ? body : JSON.stringify(body));
        };
        try {
          if (url.pathname === "/list") {
            const names = existsSync(dir)
              ? readdirSync(dir, { withFileTypes: true })
                  .filter((d) => d.isDirectory())
                  .flatMap((d) => readdirSync(join(dir, d.name)).filter((f) => f.endsWith(".json")).map((f) => `${d.name}/${f.slice(0, -5)}`))
              : [];
            return send(200, names.sort());
          }
          if (url.pathname === "/reels") {
            const reels = join(base, "reels");
            return send(200, existsSync(reels) ? readdirSync(reels, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort() : []);
          }
          if (url.pathname === "/director") {
            const id = url.searchParams.get("id") ?? "";
            if (!REEL.test(id)) return send(400, "a reel id is small letters, digits and dashes, e.g. half-space-01-sweet-spot");
            const rel = `reels/${id}/director.json`, file = join(base, rel);
            if (req.method !== "POST") return existsSync(file) ? send(200, JSON.parse(readFileSync(file, "utf8"))) : send(404, "not found");
            let body = "";
            req.on("data", (c) => (body += c));
            req.on("end", () => {
              try {
                writeIfChanged(file, JSON.parse(body));
                send(200, { path: rel, ...(runCheck(base, "scripts/check-director.ts", rel, { rule: "schema", element: "check-director" }) as object) });
              } catch (e) {
                send(400, String((e as Error).message));
              }
            });
            return;
          }
          if (url.pathname === "/draft" && req.method === "POST") {
            const id = url.searchParams.get("id") ?? "";
            if (!REEL.test(id)) return send(400, "a reel id is small letters, digits and dashes");
            if (jobs.size) return send(409, "a draft reel is being made already: wait for it");
            res.statusCode = 200;
            res.setHeader("content-type", "text/plain; charset=utf-8");
            res.setHeader("cache-control", "no-store");
            const write = (t: string) => void res.write(t);
            const done = (r: object) => res.end(`\n@@result ${JSON.stringify(r)}\n`);
            res.on("close", () => {
              if (!res.writableEnded) for (const p of jobs) p.kill();
            });
            void (async () => {
              write("## 1/3 Making the draft shot list and words from the director file\n");
              const made = await runScript(base, "scripts/draft-reel.ts", [`reels/${id}/director.json`, "--json"], write, jobs);
              let info: { cinematic: string; copy: string; id: string } | undefined;
              try {
                info = JSON.parse(made.out.trim().split("\n").pop() ?? "");
              } catch {
                info = undefined;
              }
              if (made.code || !info) return done({ ok: false, error: "draft-reel failed: fix the director file (see above), Save, and try again." });
              write(`Wrote ${info.cinematic} and ${info.copy}.\n## 2/3 Checking the draft (check-cinematic)\n`);
              const check = await runScript(base, "scripts/check-cinematic.ts", [info.cinematic], write, jobs);
              write("## 3/3 Rendering a fast draft in English (a minute or two)\n");
              const series = (JSON.parse(readFileSync(join(base, info.cinematic), "utf8")) as { series?: string }).series;
              const render = await runScript(base, "scripts/render-cinematic.ts", [info.cinematic, "en", "--draft"], write, jobs);
              const mp4 = draftVideo(base, info.id, series);
              if (render.code || !existsSync(mp4)) return done({ ok: false, check: !check.code, cinematic: info.cinematic, error: "The render failed (see above)." });
              done({ ok: true, check: !check.code, cinematic: info.cinematic, mp4: mp4.slice(base.length + 1).replace(/\\/g, "/"), video: `/api/playbook/video?id=${info.id}&series=${series ?? ""}&t=${Date.now()}` });
            })().catch((e: unknown) => done({ ok: false, error: e instanceof Error ? e.message : String(e) }));
            return;
          }
          if (url.pathname === "/video") {
            const id = url.searchParams.get("id") ?? "";
            if (!REEL.test(id)) return send(400, "a draft id");
            const file = draftVideo(base, id, url.searchParams.get("series") || undefined);
            if (!existsSync(file)) return send(404, "no draft render yet");
            const size = statSync(file).size, range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? "");
            res.setHeader("content-type", "video/mp4");
            res.setHeader("accept-ranges", "bytes");
            res.setHeader("cache-control", "no-store");
            if (range) {
              const a = range[1] ? Number(range[1]) : 0, b = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
              res.statusCode = 206;
              res.setHeader("content-range", `bytes ${a}-${b}/${size}`);
              res.setHeader("content-length", String(b - a + 1));
              createReadStream(file, { start: a, end: b }).pipe(res);
            } else {
              res.setHeader("content-length", String(size));
              createReadStream(file).pipe(res);
            }
            return;
          }
          const name = url.searchParams.get("name") ?? "";
          if (!NAME.test(name)) return send(400, "a play name is <topic>/<name>: small letters, digits and dashes, e.g. half-space/cut-back");
          if (url.pathname === "/file") {
            if (!existsSync(fileOf(name))) return send(404, "not found");
            return send(200, JSON.parse(readFileSync(fileOf(name), "utf8")));
          }
          if (url.pathname === "/save" && req.method === "POST") {
            let body = "";
            req.on("data", (c) => (body += c));
            req.on("end", () => {
              try {
                writeIfChanged(fileOf(name), JSON.parse(body));
                const rel = `playbook/plays/${name}.json`;
                send(200, { path: rel, ...(runCheck(base, "scripts/check-play.ts", rel, { rule: "schema", take: "file", element: "check-play" }) as object) });
              } catch (e) {
                send(400, String((e as Error).message));
              }
            });
            return;
          }
          return send(404, "not found");
        } catch (e) {
          return send(500, String((e as Error).message));
        }
      });
    },
  };
}
