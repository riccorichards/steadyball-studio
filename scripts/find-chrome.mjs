/**
 * A Chrome for Remotion to render with (E318). Remotion downloads its own headless shell, but
 * that download stalls on this network, so we look for one that is already on the machine:
 *
 *   1. REMOTION_BROWSER, if set and it exists;
 *   2. a Chrome Headless Shell from the HyperFrames or Puppeteer cache (newest first);
 *   3. the installed Google Chrome (or Edge);
 *
 * and null if there is none (Remotion then tries its own download).
 */
import { existsSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const EXE =
  process.platform === "win32"
    ? "chrome-headless-shell.exe"
    : "chrome-headless-shell";

/** Every file named `name` under `dir`, at most `depth` folders down. */
function findAll(dir, name, depth) {
  if (depth < 0 || !existsSync(dir)) return [];
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isFile() && e.name === name) out.push(p);
    else if (e.isDirectory()) out.push(...findAll(p, name, depth - 1));
  }
  return out;
}

export function findChrome() {
  const env = process.env.REMOTION_BROWSER;
  if (env && existsSync(env)) return env;
  const home = homedir();
  const shells = [
    join(home, ".cache/hyperframes/chrome"),
    join(home, ".cache/puppeteer"),
  ]
    .flatMap((d) => findAll(d, EXE, 5))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  if (shells.length) return shells[0];
  const installed =
    process.platform === "win32"
      ? [
          join(
            process.env.PROGRAMFILES ?? "C:/Program Files",
            "Google/Chrome/Application/chrome.exe",
          ),
          join(
            process.env["PROGRAMFILES(X86)"] ?? "C:/Program Files (x86)",
            "Google/Chrome/Application/chrome.exe",
          ),
          join(
            process.env.LOCALAPPDATA ?? join(home, "AppData/Local"),
            "Google/Chrome/Application/chrome.exe",
          ),
          join(
            process.env["PROGRAMFILES(X86)"] ?? "C:/Program Files (x86)",
            "Microsoft/Edge/Application/msedge.exe",
          ),
        ]
      : process.platform === "darwin"
        ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
        : [
            "/usr/bin/google-chrome",
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser",
          ];
  return installed.find((p) => existsSync(p)) ?? null;
}
