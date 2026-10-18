import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Studio } from "@pss/studio";
import { localAdapter } from "@pss/adapter-local";
import { validateLesson, validateTemplate, type Lesson, type Template } from "@pss/schema";

// The reference lessons and templates in the repo, offered under Open → Examples and New.
const examples: Lesson[] = Object.values(
  import.meta.glob("../../../fixtures/*.lesson.json", { eager: true, import: "default" }) as Record<string, unknown>,
).flatMap((raw) => {
  const r = validateLesson(raw);
  return r.ok ? [r.value] : [];
});
const templates: Template[] = Object.values(
  import.meta.glob("../../../templates/*.template.json", { eager: true, import: "default" }) as Record<string, unknown>,
).flatMap((raw) => {
  const r = validateTemplate(raw);
  return r.ok ? [r.value] : [];
});

const adapters = { storage: localAdapter() };

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Studio adapters={adapters} examples={examples} templates={templates} />
  </StrictMode>,
);
