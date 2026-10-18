// Writes the JSON Schema files published with @pss/schema. Run: pnpm --filter @pss/schema json-schema
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { lessonJsonSchema, scenarioSpecJsonSchema, templateJsonSchema } from "../src/json-schema";

const out = (name: string, schema: unknown) => {
  const file = fileURLToPath(new URL(`../json/${name}`, import.meta.url));
  writeFileSync(file, JSON.stringify(schema, null, 2) + "\n");
  console.log(`wrote json/${name}`);
};

out("lesson.schema.json", lessonJsonSchema());
out("scenario-spec.schema.json", scenarioSpecJsonSchema());
out("template.schema.json", templateJsonSchema());
