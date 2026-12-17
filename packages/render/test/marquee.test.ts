import { describe, expect, it } from "vitest";
import { textWidth } from "../src/metrics";
import { type SlotTile, VARIANTS } from "../src/model";
import { MARQUEE_GAP, marqueeSteps, render } from "../src/render";

const LONG = "Local session for the northwind billing project";
const tile = (title: string, marquee?: number): SlotTile => ({
  kind: "slot",
  title,
  state: "needs_input",
  badge: "WSL",
  wait: 42,
  ...(marquee === undefined ? {} : { marquee }),
});
const titleText = (svg: string, id: string): string | null => {
  const m = new RegExp(`<text id="${id}"[^>]*>([^<]*)</text>`).exec(svg);
  return m ? (m[1] ?? "") : null;
};
const fontSize = (svg: string): number =>
  Number(/<text id="vt-title-1"[^>]* font-size="(\d+)"/.exec(svg)?.[1]);
const NBSP = "\u00a0";
const WIDTH = { comfortable: 116, compact: 124 } as const;

describe.each(VARIANTS)("scrolling titles, %s", (variant) => {
  it("titles that fit without an ellipsis have no steps", () => {
    expect(marqueeSteps("atlas", variant)).toBe(0);
    expect(marqueeSteps("Mobile app", variant)).toBe(0);
    // a single word broken with a hyphen still shows in full
    expect(marqueeSteps("northwindbillingservice", variant)).toBe(0);
  });

  it("a title cut with an ellipsis loops over its characters and the gap", () => {
    expect(render(tile(LONG), { variant })).toContain("…");
    expect(marqueeSteps(LONG, variant)).toBe(LONG.length + [...MARQUEE_GAP].length);
  });

  it("without a step the tile is drawn exactly as before", () => {
    expect(render(tile(LONG, undefined), { variant })).toBe(render(tile(LONG), { variant }));
  });

  it("a title that fits ignores a step", () => {
    expect(render(tile("atlas", 3), { variant })).toBe(render(tile("atlas"), { variant }));
  });

  it("step 0 shows the start on one line in the first title size, without an ellipsis", () => {
    const svg = render(tile(LONG, 0), { variant });
    const line = titleText(svg, "vt-title-1") ?? "";
    expect(LONG.replaceAll(" ", NBSP).startsWith(line)).toBe(true);
    expect(line.length).toBeGreaterThan(4);
    expect(titleText(svg, "vt-title-2")).toBeNull();
    expect(svg).not.toContain("…");
    expect(fontSize(svg)).toBe(variant === "comfortable" ? 22 : 20);
  });

  it("every step advances one character, fits the title width and loops through the gap", () => {
    const steps = marqueeSteps(LONG, variant);
    const loop = `${LONG}${MARQUEE_GAP}${LONG}`.replaceAll(" ", NBSP);
    for (let step = 0; step < steps; step++) {
      const svg = render(tile(LONG, step), { variant });
      const line = titleText(svg, "vt-title-1") ?? "";
      expect(loop.slice(step).startsWith(line)).toBe(true);
      expect(textWidth(line, fontSize(svg), 400)).toBeLessThanOrEqual(WIDTH[variant]);
      // nothing more would fit: the window is as long as the width allows
      expect(
        textWidth(loop.slice(step, step + line.length + 1), fontSize(svg), 400),
      ).toBeGreaterThan(WIDTH[variant]);
    }
    expect(render(tile(LONG, steps), { variant })).toBe(render(tile(LONG, 0), { variant }));
  });

  it("escapes the title", () => {
    const title = `${LONG} <b>&</b>`;
    const steps = marqueeSteps(title, variant);
    for (let step = 0; step < steps; step++) {
      const svg = render(tile(title, step), { variant });
      expect(titleText(svg, "vt-title-1")).not.toMatch(/[<>]|&(?!amp;|lt;|gt;)/);
    }
  });

  it("leaves the second line to the detail, as a one-line title does", () => {
    const err: SlotTile = { ...tile(LONG, 2), state: "error", detail: "overloaded", wait: null };
    expect(render(err, { variant })).toContain('id="vt-detail"');
  });

  it("matches the file snapshot", async () => {
    for (const step of [0, 9]) {
      await expect(render(tile(LONG, step), { variant })).toMatchFileSnapshot(
        `__snapshots__/${variant}/slot-marquee-${step}.svg`,
      );
    }
  });
});
