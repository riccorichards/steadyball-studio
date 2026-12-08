/**
 * The Team page's back end (docs/pm/specs/team-dashboard.md): a Vite dev-server plugin, like the
 * Reels page's. GET /api/team counts everything again (the same as `pnpm team-stats`), writes
 * out/team-stats.json and returns it; GET /api/team/file?path=… returns one review, feedback or
 * decision file behind a number, read-only, and only from playbook/ or reels/.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import type { Plugin } from "vite";
import { collect } from "../../packages/team-stats/src/index";

export function teamApi(root: string): Plugin {
  const base = resolve(root);
  return {
    name: "team-api",
    configureServer(server) {
      server.middlewares.use("/api/team", (req, res) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        const send = (code: number, type: string, body: string) => {
          res.statusCode = code;
          res.setHeader("content-type", type);
          res.end(body);
        };
        try {
          if (url.pathname === "/file") {
            const rel = url.searchParams.get("path") ?? "";
            const abs = resolve(base, rel);
            const inside = [join(base, "playbook") + sep, join(base, "reels") + sep].some((d) => abs.startsWith(d));
            if (!inside || !abs.endsWith(".md") || !existsSync(abs)) return send(404, "text/plain", "not found");
            return send(200, "text/plain; charset=utf-8", readFileSync(abs, "utf8"));
          }
          const stats = collect(base);
          mkdirSync(join(base, "out"), { recursive: true });
          writeFileSync(join(base, "out", "team-stats.json"), `${JSON.stringify(stats, null, 2)}\n`);
          return send(200, "application/json", JSON.stringify(stats));
        } catch (e) {
          return send(500, "text/plain", String((e as Error).message));
        }
      });
    },
  };
}
