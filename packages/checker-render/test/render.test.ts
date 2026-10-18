// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { checkRender } from "@pss/checker-render";

/** jsdom has no layout, so each element gets a fixed rect. */
function el(tag: string, attrs: Record<string, string>, rect: [number, number, number, number], parent: Element) {
  const e = parent.ownerDocument.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  const [left, top, width, height] = rect;
  e.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
  parent.appendChild(e);
  return e;
}

describe("render checks", () => {
  it("passes a clean layout", () => {
    const root = document.createElement("div");
    el("div", { "data-pss-text": "banner" }, [8, 8, 344, 44], root);
    const bar = el("div", { "data-pss-text": "bar" }, [8, 576, 344, 56], root);
    el("button", { "data-pss": "check" }, [8, 576, 344, 56], bar);
    el("g", { "data-pss-token": "h8" }, [170, 300, 22, 22], root);
    el("g", { "data-pss-token": "h9" }, [240, 300, 22, 22], root);
    expect(checkRender(root, { relevant: ["h8"], touchable: ["h8", "h9"] })).toEqual([]);
  });

  it("finds overlapping text, hidden players, small buttons and crowded targets", () => {
    const root = document.createElement("div");
    el("div", { "data-pss-text": "banner" }, [8, 8, 344, 80], root);
    el("div", { "data-pss-text": "fail" }, [8, 60, 344, 80], root);
    el("button", { "data-pss": "undo" }, [8, 576, 40, 40], root);
    el("g", { "data-pss-token": "h8" }, [100, 20, 22, 22], root);
    el("g", { "data-pss-token": "h9" }, [120, 300, 22, 22], root);
    el("g", { "data-pss-token": "h7" }, [140, 300, 22, 22], root);
    const checks = checkRender(root, { relevant: ["h8"], touchable: ["h9", "h7"] }).map((i) => i.check);
    expect(checks).toContain("text-collision");
    expect(checks).toContain("token-hidden");
    expect(checks.filter((c) => c === "touch-targets")).toHaveLength(2);
  });
});
