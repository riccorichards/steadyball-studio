import React from "react";
import { Composition, registerRoot } from "remotion";
import { FPS, H, W, framesOf } from "./plan.ts";
import { Reel, planOf, type ReelProps } from "./Reel.tsx";
import sample from "../../../vendor/steadyball/supabase/seed/content/cover-shadow-d1/cover-shadow-d1.json";

/** Remotion's root (E280): one composition; its length comes from the lesson it is given. */
const Root: React.FC = () => (
  <Composition
    id="Reel"
    component={Reel as unknown as React.FC<Record<string, unknown>>}
    fps={FPS}
    width={W}
    height={H}
    durationInFrames={30}
    defaultProps={{ lesson: sample, lang: "ka" } as Record<string, unknown>}
    calculateMetadata={({ props }) => ({
      durationInFrames: framesOf(planOf(props as unknown as ReelProps).total),
    })}
  />
);

registerRoot(Root);
