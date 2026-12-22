import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Studio } from "@pss/studio";
import { localAdapter } from "@pss/adapter-local";
import {
  validateLesson,
  validateTemplate,
  type Lesson,
  type Template,
} from "@pss/schema";
import conceptSeed from "../../../vendor/steadyball/supabase/seed/concepts.json";
import { appBridge } from "./app-bridge";

// The reference lessons and templates in the repo, offered under Open → Examples and New.
const examples: Lesson[] = Object.values(
  import.meta.glob("../../../fixtures/*.lesson.json", {
    eager: true,
    import: "default",
  }) as Record<string, unknown>,
).flatMap((raw) => {
  const r = validateLesson(raw);
  return r.ok ? [r.value] : [];
});
const templates: Template[] = Object.values(
  import.meta.glob("../../../templates/*.template.json", {
    eager: true,
    import: "default",
  }) as Record<string, unknown>,
).flatMap((raw) => {
  const r = validateTemplate(raw);
  return r.ok ? [r.value] : [];
});

const adapters = {
  storage: localAdapter(),
  // D24: the app's puzzle files, its checker, and its own puzzle screen for the Play-test.
  app: appBridge({ testUrl: "/app-player.html", concepts: conceptSeed.concepts }),
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Studio adapters={adapters} examples={examples} templates={templates} />
    {/* E318: the Reels page (voices, MP4s and the app's files from a lesson) */}
    <a
      href="/reels.html"
      style={{
        position: "fixed",
        right: 16,
        bottom: 16,
        zIndex: 50,
        padding: "9px 16px",
        borderRadius: 999,
        background: "#ffc81e",
        color: "#1b1446",
        font: "800 14px/1 system-ui, sans-serif",
        textDecoration: "none",
        boxShadow: "0 4px 14px rgba(0,0,0,0.35)",
      }}
    >
      Reels · Create MP4
    </a>
    {/* the Team page: the reel team's points and KPIs per role */}
    <a
      href="/team.html"
      style={{
        position: "fixed",
        right: 196,
        bottom: 16,
        zIndex: 50,
        padding: "9px 16px",
        borderRadius: 999,
        background: "#45d6ff",
        color: "#1b1446",
        font: "800 14px/1 system-ui, sans-serif",
        textDecoration: "none",
        boxShadow: "0 4px 14px rgba(0,0,0,0.35)",
      }}
    >
      Team
    </a>
  </StrictMode>,
);
