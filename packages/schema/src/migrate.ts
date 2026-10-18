import { SCHEMA_VERSION } from "./lesson";

/** Upgrades a document from version n to n + 1. Add one entry per schema bump. */
type Migration = (doc: Record<string, unknown>) => Record<string, unknown>;
const MIGRATIONS: Record<number, Migration> = {
  // 1: (doc) => ({ ...doc, schemaVersion: 2, /* … */ }),
};

export type MigrateResult =
  | { ok: true; doc: unknown; migratedFrom?: number }
  | { ok: false; message: string };

/** Bring any stored lesson or template up to the current schemaVersion. */
export function migrate(raw: unknown): MigrateResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return { ok: true, doc: raw };
  const doc = raw as Record<string, unknown>;
  const v = doc.schemaVersion;
  if (typeof v !== "number" || !Number.isInteger(v)) return { ok: true, doc }; // schema validation reports it
  if (v > SCHEMA_VERSION) {
    return { ok: false, message: `schemaVersion ${v} is newer than this package supports (${SCHEMA_VERSION}); update @pss/schema` };
  }
  let cur = doc;
  for (let n = v; n < SCHEMA_VERSION; n++) {
    const m = MIGRATIONS[n];
    if (!m) return { ok: false, message: `No migration from schemaVersion ${n}` };
    cur = m(cur);
  }
  return v === SCHEMA_VERSION ? { ok: true, doc: cur } : { ok: true, doc: cur, migratedFrom: v };
}
