import type { Lesson, LessonMeta } from "./lesson";
import type { LessonStatus } from "./common";
import type { Template } from "./template";
import type { ScenarioSpec } from "./spec";

/** What a library list shows without loading the whole lesson. */
export interface LessonSummary {
  id: string;
  version: number;
  title: LessonMeta["title"];
  topic: string;
  level: LessonMeta["level"];
  difficulty: number;
  status: LessonStatus;
  updatedAt: string;
}

/**
 * Storage the host provides (brief §1). The Studio never talks to a backend directly.
 * `save` returns the stored version; versions only go up.
 */
export interface StorageAdapter {
  list(q?: { tag?: string; status?: LessonStatus; topic?: string }): Promise<LessonSummary[]>;
  load(id: string): Promise<Lesson>;
  save(lesson: Lesson): Promise<{ id: string; version: number }>;
  remove(id: string): Promise<void>;
  /** Optional template store; the Studio falls back to the templates it is given. */
  listTemplates?(): Promise<Template[]>;
  saveTemplate?(t: Template): Promise<void>;
}

/** AI batch request (M6). */
export interface BatchRequest {
  topic: string;
  count: number;
  levels?: LessonMeta["level"][];
  ageBand?: LessonMeta["ageBand"];
  notes?: string;
}

export interface StudioAdapters {
  storage: StorageAdapter;
  assets?: { soundUrl?: (key: string) => string | undefined };
  /** AI is optional: the Studio works fully without it. */
  generator?: { generate(req: BatchRequest): Promise<ScenarioSpec[]> };
  currentAuthor?: () => { id: string; name: string } | null;
}

export const summarize = (l: Lesson, version: number, updatedAt: string): LessonSummary => ({
  id: l.id,
  version,
  title: l.meta.title,
  topic: l.meta.topic,
  level: l.meta.level,
  difficulty: l.meta.difficulty,
  status: l.meta.status,
  updatedAt,
});
