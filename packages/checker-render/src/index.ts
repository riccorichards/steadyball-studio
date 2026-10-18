/**
 * D9: checks that need a real layout. Run against a mounted player
 * (the Studio play-test runs them live; CI runs them in a browser).
 * The player marks its parts with data attributes:
 *   [data-pss-text]  banner, bar, fail sheet, victory card…
 *   [data-pss-token] one per player token (value = player id)
 */

export const TOUCH_TARGET_PX = 44;

export type RenderCheck = "text-collision" | "token-hidden" | "touch-targets";

export interface RenderIssue {
  check: RenderCheck;
  message: string;
  /** What collided: data-pss-text names or token ids. */
  items: string[];
}

export interface RenderCheckOpts {
  /** Players that matter to the task; they must not hide behind text. */
  relevant?: readonly string[];
  /** Touchable players; their centres must be ≥ 44 px apart. */
  touchable?: readonly string[];
}

interface Box {
  name: string;
  el: Element;
  r: { left: number; top: number; right: number; bottom: number; width: number; height: number };
}

const visible = (el: Element): boolean => {
  const view = el.ownerDocument.defaultView;
  let cur: Element | null = el;
  while (cur) {
    const cs = view?.getComputedStyle(cur);
    if (cs && (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0")) return false;
    cur = cur.parentElement;
  }
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

const box = (name: string, el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { name, el, r: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } };
};

const overlap = (a: Box["r"], b: Box["r"], tol = 0.5): boolean =>
  a.left < b.right - tol && b.left < a.right - tol && a.top < b.bottom - tol && b.top < a.bottom - tol;

/** Inspect a mounted player and report layout problems. */
export function checkRender(root: Element, opts: RenderCheckOpts = {}): RenderIssue[] {
  const issues: RenderIssue[] = [];
  const texts = [...root.querySelectorAll("[data-pss-text]")].filter(visible).map((el) => box(el.getAttribute("data-pss-text") ?? "?", el));

  // Text never overlaps text (nested parts of one panel are fine).
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i]!;
      const b = texts[j]!;
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (overlap(a.r, b.r)) issues.push({ check: "text-collision", message: `"${a.name}" overlaps "${b.name}"`, items: [a.name, b.name] });
    }
  }

  // Players that matter must not sit under the banner or the buttons.
  const tokens = new Map([...root.querySelectorAll("[data-pss-token]")].map((el) => [el.getAttribute("data-pss-token") ?? "?", el] as const));
  for (const id of opts.relevant ?? []) {
    const el = tokens.get(id);
    if (!el || !visible(el)) continue;
    const t = box(id, el);
    for (const tx of texts) {
      if (overlap(t.r, tx.r)) issues.push({ check: "token-hidden", message: `${id} is hidden behind "${tx.name}"`, items: [id, tx.name] });
    }
  }

  // Buttons are at least 44 × 44 px.
  for (const b of root.querySelectorAll("button")) {
    if (!visible(b)) continue;
    const r = b.getBoundingClientRect();
    if (r.width < TOUCH_TARGET_PX || r.height < TOUCH_TARGET_PX) {
      const name = b.getAttribute("data-pss") ?? b.textContent?.trim() ?? "button";
      issues.push({ check: "touch-targets", message: `Button "${name}" is ${Math.round(r.width)} × ${Math.round(r.height)} px (min ${TOUCH_TARGET_PX})`, items: [name] });
    }
  }

  // Touchable players are far enough apart to pick the right one.
  const touch = (opts.touchable ?? []).flatMap((id) => {
    const el = tokens.get(id);
    if (!el || !visible(el)) return [];
    const r = el.getBoundingClientRect();
    return [{ id, x: r.left + r.width / 2, y: r.top + r.height / 2 }];
  });
  for (let i = 0; i < touch.length; i++) {
    for (let j = i + 1; j < touch.length; j++) {
      const a = touch[i]!;
      const b = touch[j]!;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < TOUCH_TARGET_PX) issues.push({ check: "touch-targets", message: `${a.id} and ${b.id} are ${Math.round(d)} px apart (min ${TOUCH_TARGET_PX})`, items: [a.id, b.id] });
    }
  }
  return issues;
}
