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

export interface AppIssue {
  severity: "error" | "warning";
  /** Path into the lesson (not into the app's file), so the checker can jump to it. */
  path: (string | number)[];
  message: string;
}

/**
 * The SteadyBall app's own puzzle format, checker and player (D24). Optional: without it the
 * Studio works with its own lessons only.
 */
export interface AppAdapter {
  /** A page that plays the app's puzzle screen; it speaks the messages in `PlayTest`. */
  testUrl: string;
  /** Is this JSON one of the app's puzzle files? */
  matches(raw: unknown): boolean;
  /** Open one: a lesson to edit, with the file kept in `lesson.app`. Throws when it can't be read. */
  open(raw: unknown): Lesson;
  /** The lesson as the app's puzzle file. Throws, with a reason, when the app has no such puzzle. */
  toApp(lesson: Lesson): Record<string, unknown>;
  /** The app's own checks, the ones that run before publishing. */
  check(lesson: Lesson): AppIssue[];
  /** False for the app's question formats (tap the mistake, flash scan…): their task can't be edited here. */
  hasPitchTask(lesson: Lesson): boolean;
}

export interface StudioAdapters {
  storage: StorageAdapter;
  app?: AppAdapter;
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
