// Write the cinema block catalog, packages/cinema/CATALOG.md, from the schema and the library:
//
//   pnpm cinema-catalog [--check]
//
// --check only compares (exit 1 when the file is stale); the cinema tests do the same in CI.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { catalogMarkdown } from "../packages/cinema/src/catalog";
import { root } from "./cinematic-io";

const file = join(root, "packages/cinema/CATALOG.md");
const md = catalogMarkdown();
const now = existsSync(file) ? readFileSync(file, "utf8").replace(/\r\n/g, "\n") : "";
if (process.argv.includes("--check")) {
  if (now !== md) {
    console.error(`✗ ${relative(process.cwd(), file)} is stale: run pnpm cinema-catalog`);
    process.exit(1);
  }
  console.log(`✓ ${relative(process.cwd(), file)} is up to date`);
} else {
  writeFileSync(file, md);
  console.log(`✓ ${relative(process.cwd(), file)} (${md.split("\n").length - 1} lines)`);
}
