// Recorded plays on disk (docs/pm/specs/playbook-recorder.md): playbook/plays/<topic>/<name>.json.
// A shot list's take references ("play": "<topic>/<name>#<take>") are inlined as defs here, when the
// shot list is loaded, so the check, the voice and the render see plain plays.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolvePlayRefs } from "../packages/cinema/src/playfile";

// (no `new URL`: under jsdom tests the global URL is jsdom's)
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const PLAYS_DIR = join(root, "playbook/plays");

/** A play file's JSON by name ("half-space/sweet-spot"), or undefined when there is none. */
export function readPlayFile(name: string, dir = PLAYS_DIR): unknown | undefined {
  if (!/^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*$/.test(name)) return undefined;
  const file = join(dir, `${name}.json`);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined;
}

/** The shot list with its recorded takes inlined (unresolved references stay; the check names them).
 *  `dir`: where the plays are, or several places, the first that has the play wins (a test shot list
 *  carries its own plays in plays/ next to it). */
export function resolveShotList<T>(raw: T, dir: string | string[] = PLAYS_DIR): { list: T; problems: string[] } {
  const dirs = Array.isArray(dir) ? dir : [dir];
  return resolvePlayRefs(raw, (name) => {
    for (const d of dirs) {
      const json = readPlayFile(name, d);
      if (json !== undefined) return json;
    }
    return undefined;
  });
}
