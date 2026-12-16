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
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { Plugin } from "vite";
import { samePlay } from "../../packages/studio/src/playEdit";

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

export function playbookApi(root: string): Plugin {
  const base = resolve(root);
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
