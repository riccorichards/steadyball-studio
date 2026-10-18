import { z } from "zod";
import { LessonSchema } from "./lesson";
import { ScenarioSpecSchema } from "./spec";
import { TemplateSchema } from "./template";

const BASE = "https://pitch-scenario-studio.dev/schema/v1";

/** JSON Schema (draft 2020-12) for hosts that do not use TypeScript. */
export function lessonJsonSchema(): Record<string, unknown> {
  return { $id: `${BASE}/lesson.schema.json`, title: "Pitch Scenario Studio lesson", ...z.toJSONSchema(LessonSchema) };
}
export function scenarioSpecJsonSchema(): Record<string, unknown> {
  return { $id: `${BASE}/scenario-spec.schema.json`, title: "Pitch Scenario Studio scenario spec (AI input)", ...z.toJSONSchema(ScenarioSpecSchema) };
}
export function templateJsonSchema(): Record<string, unknown> {
  return { $id: `${BASE}/template.schema.json`, title: "Pitch Scenario Studio template", ...z.toJSONSchema(TemplateSchema) };
}
