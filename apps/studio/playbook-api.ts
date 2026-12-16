/**
 * The Playbook page's back end (docs/pm/specs/playbook-recorder.md): a Vite dev-server plugin, like
 * the Team page's. Local only.
 *   GET  /api/playbook/list            the play names under playbook/plays/ ("half-space/sweet-spot")
 *   GET  /api/playbook/file?name=…     one play file
 *   POST /api/playbook/save?name=…     writes playbook/plays/<name>.json, then runs pnpm check-play on
 *                                      it and returns { path, ok, findings } (its --json output). A
 *                                      play equal to the file on disk (whatever the key order) is
 *                                      not rewritten, so an unedited old file stays byte for byte.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { Plugin } from "vite";
import { samePlay } from "../../packages/studio/src/playEdit";

const NAME = /^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*$/;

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
                const play = JSON.parse(body);
                let old: unknown;
                try {
                  old = existsSync(fileOf(name)) ? JSON.parse(readFileSync(fileOf(name), "utf8")) : undefined;
                } catch {
                  old = undefined; // a broken file on disk is replaced
                }
                if (old === undefined || !samePlay(old, play)) {
                  mkdirSync(dirname(fileOf(name)), { recursive: true });
                  writeFileSync(fileOf(name), `${JSON.stringify(play, null, 2)}\n`);
                }
                const rel = `playbook/plays/${name}.json`;
                const r = spawnSync(process.execPath, ["--import", "tsx", "--conditions=source", join(base, "scripts/check-play.ts"), rel, "--json"], { cwd: base, encoding: "utf8" });
                let check: unknown;
                try {
                  check = JSON.parse(r.stdout);
                } catch {
                  check = { ok: false, findings: [{ rule: "schema", take: "file", element: "check-play", message: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim().slice(-800) }] };
                }
                send(200, { path: rel, ...(check as object) });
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
