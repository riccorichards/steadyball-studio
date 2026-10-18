import { migrate, summarize, validateTemplate, type Lesson, type LessonSummary, type StorageAdapter, type Template } from "@pss/schema";

/** The subset of the Web Storage API we use; pass a Map-backed object in tests. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface Record_ {
  lesson: Lesson;
  version: number;
  updatedAt: string;
}

export function memoryStore(): KeyValueStore {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

/**
 * Lessons stored as JSON under `${prefix}lesson:<id>`, with an index of ids.
 * Works offline; nothing leaves the browser.
 */
export function localAdapter(opts: { store?: KeyValueStore; prefix?: string; now?: () => Date } = {}): StorageAdapter {
  const store = opts.store ?? (globalThis as { localStorage?: KeyValueStore }).localStorage ?? memoryStore();
  const prefix = opts.prefix ?? "pss:";
  const now = opts.now ?? (() => new Date());
  const indexKey = `${prefix}index`;
  const tplKey = `${prefix}templates`;

  const readIndex = (): string[] => {
    try {
      const v = JSON.parse(store.getItem(indexKey) ?? "[]");
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  };
  const writeIndex = (ids: string[]) => store.setItem(indexKey, JSON.stringify([...new Set(ids)].sort()));
  const read = (id: string): Record_ | null => {
    const raw = store.getItem(`${prefix}lesson:${id}`);
    if (!raw) return null;
    try {
      const r = JSON.parse(raw) as Record_;
      const m = migrate(r.lesson);
      return m.ok ? { ...r, lesson: m.doc as Lesson } : null;
    } catch {
      return null;
    }
  };

  return {
    async list(q) {
      const out: LessonSummary[] = [];
      for (const id of readIndex()) {
        const r = read(id);
        if (!r) continue;
        const l = r.lesson;
        if (q?.status && l.meta.status !== q.status) continue;
        if (q?.topic && l.meta.topic !== q.topic) continue;
        if (q?.tag && !(l.meta.tags ?? []).includes(q.tag)) continue;
        out.push(summarize(l, r.version, r.updatedAt));
      }
      return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
    async load(id) {
      const r = read(id);
      if (!r) throw new Error(`No saved lesson "${id}"`);
      return r.lesson;
    },
    async save(lesson) {
      const prev = read(lesson.id);
      const version = (prev?.version ?? 0) + 1;
      const rec: Record_ = { lesson, version, updatedAt: now().toISOString() };
      store.setItem(`${prefix}lesson:${lesson.id}`, JSON.stringify(rec));
      writeIndex([...readIndex(), lesson.id]);
      return { id: lesson.id, version };
    },
    async remove(id) {
      store.removeItem(`${prefix}lesson:${id}`);
      writeIndex(readIndex().filter((x) => x !== id));
    },
    async listTemplates() {
      try {
        const arr = JSON.parse(store.getItem(tplKey) ?? "[]") as unknown[];
        return arr.flatMap((t) => {
          const v = validateTemplate(t);
          return v.ok ? [v.value] : [];
        });
      } catch {
        return [];
      }
    },
    async saveTemplate(t: Template) {
      const all = (await this.listTemplates!()).filter((x) => x.id !== t.id);
      store.setItem(tplKey, JSON.stringify([...all, t]));
    },
  };
}
