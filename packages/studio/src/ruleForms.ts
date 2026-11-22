import { RULE_DEFAULTS, type InteractionType, type Lesson, type Rule } from "@pss/schema";

/** How a rule parameter is edited. */
export type FieldKind =
  | "player"
  | "playerSet"
  | "zone"
  | "target"
  | "targets"
  | "number"
  | "order"
  | "orders"
  | "correct"
  /** home / away. */
  | "team"
  /** Several players (ticked). */
  | "players"
  /** A player, or nobody (the field is left out). */
  | "optPlayer";

export interface FieldSpec {
  key: string;
  label: string;
  kind: FieldKind;
  optional?: boolean;
  /** Shown as the placeholder when a number is left empty. */
  defaultValue?: number;
  unit?: "m" | "°";
  team?: "home" | "away";
  help?: string;
}

export interface RuleSpec {
  type: Rule["type"];
  /** One line a coach understands. */
  label: string;
  description: string;
  defaultFailKey: string;
  /** Interactions this rule makes sense for. */
  works: InteractionType[];
  fields: FieldSpec[];
}

const POS: InteractionType[] = ["drag", "path", "dribble"];

export const RULE_SPECS: RuleSpec[] = [
  {
    type: "in_zone",
    label: "Ends in a zone",
    description: "The player must finish inside an area.",
    defaultFailKey: "zone",
    works: POS,
    fields: [
      { key: "who", label: "Player", kind: "player" },
      { key: "zone", label: "Zone", kind: "zone" },
      { key: "toleranceM", label: "Extra room", kind: "number", optional: true, defaultValue: 0, unit: "m" },
    ],
  },
  {
    type: "lane_open",
    label: "Pass lane is open",
    description: "No opponent is close to the line of the pass.",
    defaultFailKey: "lane",
    works: POS,
    fields: [
      { key: "from", label: "Passer", kind: "player", team: "home" },
      { key: "to", label: "Receiver", kind: "player", team: "home" },
      { key: "clearanceM", label: "Clear by", kind: "number", optional: true, defaultValue: RULE_DEFAULTS.lane_open.clearanceM, unit: "m" },
    ],
  },
  {
    type: "sees",
    label: "Can see",
    description: "The player's body faces so they see each target.",
    defaultFailKey: "body",
    works: POS,
    fields: [
      { key: "who", label: "Player", kind: "player" },
      { key: "targets", label: "Must see", kind: "targets" },
      { key: "halfAngle", label: "Vision half-angle", kind: "number", optional: true, defaultValue: RULE_DEFAULTS.sees.halfAngle, unit: "°" },
    ],
  },
  {
    type: "diagonal_behind",
    label: "Diagonal behind a defender",
    description: "The run ends behind the defender, at an angle between two limits.",
    defaultFailKey: "angle",
    works: POS,
    fields: [
      { key: "who", label: "Runner", kind: "player" },
      { key: "defender", label: "Defender", kind: "player", team: "away" },
      { key: "minDeg", label: "Min angle", kind: "number", defaultValue: 20, unit: "°" },
      { key: "maxDeg", label: "Max angle", kind: "number", defaultValue: 70, unit: "°" },
    ],
  },
  {
    type: "onside_at_pass",
    label: "Onside at the pass",
    description: "When the pass is played, the runner is level or behind the line.",
    defaultFailKey: "offside",
    works: ["path"],
    fields: [
      { key: "who", label: "Runner", kind: "player" },
      { key: "passAfterM", label: "Pass after", kind: "number", defaultValue: 12, unit: "m", help: "How far the runner has run when the pass is played" },
    ],
  },
  {
    type: "path_clear",
    label: "Run stays clear",
    description: "The drawn run never comes too close to an opponent.",
    defaultFailKey: "blocked",
    works: ["path"],
    fields: [
      { key: "who", label: "Runner", kind: "player" },
      { key: "minM", label: "Keep away by", kind: "number", optional: true, defaultValue: RULE_DEFAULTS.path_clear.minM, unit: "m" },
    ],
  },
  {
    type: "sequence",
    label: "Passes in order",
    description: "The passes go through the players in the right order.",
    defaultFailKey: "order",
    works: ["pass_sequence"],
    fields: [{ key: "order", label: "Order", kind: "order" }],
  },
  {
    type: "min_distance",
    label: "Keeps a distance",
    description: "The player stays at least this far from someone.",
    defaultFailKey: "tooClose",
    works: POS,
    fields: [
      { key: "who", label: "Player", kind: "player" },
      { key: "from", label: "From", kind: "playerSet" },
      { key: "m", label: "At least", kind: "number", defaultValue: 3, unit: "m" },
    ],
  },
  {
    type: "max_distance",
    label: "Stays close",
    description: "The player ends no further than this from a target.",
    defaultFailKey: "tooFar",
    works: POS,
    fields: [
      { key: "who", label: "Player", kind: "player" },
      { key: "to", label: "To", kind: "target" },
      { key: "m", label: "At most", kind: "number", defaultValue: 8, unit: "m" },
    ],
  },
  {
    type: "out_of_shadow",
    label: "Out of a presser's shadow",
    description: "The receiver is not hidden behind a pressing opponent.",
    defaultFailKey: "shadow",
    works: POS,
    fields: [
      { key: "who", label: "Receiver", kind: "player", team: "home" },
      { key: "presser", label: "Presser", kind: "player", team: "away" },
      { key: "lengthM", label: "Shadow length", kind: "number", optional: true, defaultValue: RULE_DEFAULTS.out_of_shadow.lengthM, unit: "m" },
      { key: "halfAngle", label: "Shadow angle", kind: "number", optional: true, defaultValue: RULE_DEFAULTS.out_of_shadow.halfAngle, unit: "°" },
    ],
  },
  {
    type: "in_shadow",
    label: "Hides the receiver",
    description: "Defending: the presser's run hides the receiver in his shadow.",
    defaultFailKey: "shadow",
    works: POS,
    fields: [
      { key: "presser", label: "Presser", kind: "player", team: "home" },
      { key: "target", label: "Receiver to hide", kind: "player", team: "away" },
      { key: "lengthM", label: "Shadow length", kind: "number", optional: true, defaultValue: RULE_DEFAULTS.in_shadow.lengthM, unit: "m" },
      { key: "halfAngle", label: "Shadow angle", kind: "number", optional: true, defaultValue: RULE_DEFAULTS.in_shadow.halfAngle, unit: "°" },
    ],
  },
  {
    type: "reaches_first",
    label: "Gets to the ball first",
    description: "Pass into space: this player wins the race to the ball, ahead of every opponent.",
    defaultFailKey: "race",
    works: ["pass_space"],
    fields: [
      { key: "who", label: "Receiver", kind: "player", team: "home" },
      { key: "marginM", label: "Ahead by", kind: "number", optional: true, defaultValue: RULE_DEFAULTS.reaches_first.marginM, unit: "m" },
    ],
  },
  {
    type: "pass_clear",
    label: "Pass is not cut out",
    description: "Pass into space: no opponent can get to the ball on its way.",
    defaultFailKey: "cut",
    works: ["pass_space", "dribble"],
    fields: [{ key: "clearanceM", label: "Safe by", kind: "number", optional: true, defaultValue: RULE_DEFAULTS.pass_clear.clearanceM, unit: "m" }],
  },
  {
    type: "breaks_line",
    label: "Pass breaks a line",
    description: "The pass goes beyond the line these defenders make.",
    defaultFailKey: "line",
    works: ["drag", "path", "pass_space", "dribble"],
    fields: [
      { key: "line", label: "Defenders in the line", kind: "players", team: "away" },
      { key: "to", label: "Receiver", kind: "optPlayer", team: "home", help: "Leave empty for a pass into space" },
    ],
  },
  {
    type: "gap_width",
    label: "A gap opens",
    description: "Two players (usually defenders) end at least this far apart.",
    defaultFailKey: "gap",
    works: POS,
    fields: [
      { key: "a", label: "Player", kind: "player", team: "away" },
      { key: "b", label: "Player", kind: "player", team: "away" },
      { key: "m", label: "At least", kind: "number", defaultValue: 12, unit: "m" },
    ],
  },
  {
    type: "count_in_zone",
    label: "Numbers in an area",
    description: "At least / at most this many players of a team in the area (an overload).",
    defaultFailKey: "numbers",
    works: ["drag", "path", "pass_space", "dribble"],
    fields: [
      { key: "zone", label: "Area", kind: "zone" },
      { key: "team", label: "Team", kind: "team" },
      { key: "min", label: "At least", kind: "number", optional: true },
      { key: "max", label: "At most", kind: "number", optional: true },
    ],
  },
  {
    type: "lead_pass",
    label: "Pass in front of him",
    description: "The pass goes into the space in front of the receiver (towards goal), not to his feet.",
    defaultFailKey: "feet",
    works: ["pass_space", "dribble"],
    fields: [
      { key: "who", label: "Receiver", kind: "player", team: "home" },
      { key: "minM", label: "At least", kind: "number", optional: true, defaultValue: RULE_DEFAULTS.lead_pass.minM, unit: "m" },
      { key: "maxM", label: "At most", kind: "number", optional: true, defaultValue: RULE_DEFAULTS.lead_pass.maxM, unit: "m" },
    ],
  },
  {
    type: "keeps_ball",
    label: "Keeps the ball",
    description: "Dribble: nobody tackles the ball carrier during the carry.",
    defaultFailKey: "tackled",
    works: ["dribble"],
    fields: [{ key: "marginM", label: "Safe by", kind: "number", optional: true, defaultValue: RULE_DEFAULTS.keeps_ball.marginM, unit: "m" }],
  },
  {
    type: "commits",
    label: "Draws the defender",
    description: "Dribble: when the ball is released, this defender has come to the carrier (he is committed).",
    defaultFailKey: "early",
    works: ["dribble"],
    fields: [
      { key: "who", label: "Defender", kind: "player", team: "away" },
      { key: "m", label: "Within", kind: "number", optional: true, defaultValue: RULE_DEFAULTS.commits.m, unit: "m" },
    ],
  },
  {
    type: "picks",
    label: "Picks the right answer",
    description: "The child taps the right spot or player.",
    defaultFailKey: "pick",
    works: ["choose", "tap_target"],
    fields: [{ key: "correct", label: "Right answer", kind: "correct" }],
  },
];

export const ruleSpec = (type: Rule["type"]): RuleSpec => RULE_SPECS.find((s) => s.type === type)!;

/** A failKey not used yet in this lesson. */
export function uniqueFailKey(lesson: Lesson, base: string): string {
  const used = new Set(lesson.rules.map((r) => r.failKey));
  if (!used.has(base)) return base;
  for (let i = 2; ; i++) if (!used.has(`${base}${i}`)) return `${base}${i}`;
}

/** A new rule with every required field filled from the scene, ready to adjust. */
export function defaultRule(type: Rule["type"], lesson: Lesson): Rule {
  const players = lesson.scene.players;
  const holder = "holder" in lesson.scene.ball ? lesson.scene.ball.holder : undefined;
  const child = lesson.interaction.who[0] ?? players.find((p) => p.highlight)?.id ?? players.find((p) => p.team === "home")?.id ?? players[0]!.id;
  const firstAway = players.find((p) => p.team === "away")?.id ?? players[0]!.id;
  const passer = holder && holder !== child ? holder : players.find((p) => p.team === "home" && p.id !== child)?.id ?? child;
  const failKey = uniqueFailKey(lesson, ruleSpec(type).defaultFailKey);
  const at = (lesson.solution.moves?.[child]?.at ?? players.find((p) => p.id === child)?.at) as { x: number; y: number } | undefined;
  const c = at && "x" in at ? at : { x: 50, y: 60 };
  const zone = { x0: Math.max(0, c.x - 6), x1: Math.min(100, c.x + 6), y0: Math.max(0, c.y - 5), y1: Math.min(100, c.y + 5) };
  switch (type) {
    case "in_zone":
      return { type, failKey, params: { who: child, zone } };
    case "lane_open":
      return { type, failKey, params: { from: passer, to: child } };
    case "sees":
      return { type, failKey, params: { who: child, targets: ["ball", "goal.opp"] } };
    case "diagonal_behind":
      return { type, failKey, params: { who: child, defender: firstAway, minDeg: 20, maxDeg: 70 } };
    case "onside_at_pass":
      return { type, failKey, params: { who: child, passAfterM: lesson.interaction.path?.passAfterM ?? 12 } };
    case "path_clear":
      return { type, failKey, params: { who: child } };
    case "sequence": {
      const order = lesson.solution.sequence ?? [passer, child].filter((v, i, a) => a.indexOf(v) === i);
      return { type, failKey, params: { order: order.length >= 2 ? order : [passer, child] } };
    }
    case "min_distance":
      return { type, failKey, params: { who: child, from: { team: "away" }, m: 3 } };
    case "max_distance":
      return { type, failKey, params: { who: child, to: "ball", m: 8 } };
    case "out_of_shadow":
      return { type, failKey, params: { who: child, presser: firstAway } };
    case "in_shadow":
      return { type, failKey, params: { presser: child, target: players.find((p) => p.team === "away" && p.id !== firstAway)?.id ?? firstAway } };
    case "picks": {
      const correct = lesson.interaction.options?.[0]?.id ?? (typeof lesson.solution.pick === "string" ? lesson.solution.pick : child);
      return { type, failKey, params: { correct } };
    }
    case "reaches_first":
      return { type, failKey, params: { who: child } };
    case "pass_clear":
      return { type, failKey, params: {} };
    case "breaks_line": {
      const away = players.filter((p) => p.team === "away" && !p.isGK).map((p) => p.id);
      const line = away.length >= 2 ? away.slice(0, 2) : [firstAway, firstAway];
      return lesson.interaction.type === "pass_space" || lesson.interaction.type === "dribble" ? { type, failKey, params: { line } } : { type, failKey, params: { line, to: child } };
    }
    case "gap_width": {
      const away = players.filter((p) => p.team === "away" && !p.isGK).map((p) => p.id);
      return { type, failKey, params: { a: away[0] ?? firstAway, b: away[1] ?? firstAway, m: 12 } };
    }
    case "count_in_zone":
      return { type, failKey, params: { zone, team: "home", min: 3 } };
    case "keeps_ball":
      return { type, failKey, params: {} };
    case "lead_pass":
      return { type, failKey, params: { who: lesson.interaction.type === "pass_space" ? (lesson.interaction.who[0] ?? child) : (typeof lesson.solution.release === "string" ? lesson.solution.release : child) } };
    case "commits": {
      const carrier = lesson.interaction.who[0];
      const engager = players.find((p) => p.team === "away" && p.behaviour && "target" in p.behaviour && p.behaviour.target === carrier)?.id;
      return { type, failKey, params: { who: engager ?? firstAway } };
    }
  }
}

/** Rules a coach can add for the current interaction. */
export const rulesFor = (type: InteractionType): RuleSpec[] => RULE_SPECS.filter((s) => s.works.includes(type));
