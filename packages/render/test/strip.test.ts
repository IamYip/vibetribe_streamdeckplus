import { describe, expect, it } from "vitest";
import { STRIP_SAMPLES } from "../scripts/strip-samples";
import type { StripTile } from "../src/model";
import { renderStrip, STRIP_MIN_FONT } from "../src/strip";

const sizes = (svg: string): number[] =>
  [...svg.matchAll(/font-size="([\d.]+)"/g)].map((m) => Number(m[1]));
const textOf = (svg: string, id: string): string | undefined =>
  new RegExp(`<text id="${id}"[^>]*>([^<]*)</text>`).exec(svg)?.[1];
const sample = (name: string): StripTile => {
  const found = STRIP_SAMPLES.find(([n]) => n === name);
  if (!found) throw new Error(`no sample ${name}`);
  return found[1];
};

describe("touch strip images", () => {
  it("has a sample for every strip kind", () => {
    const kinds = new Set(STRIP_SAMPLES.map(([, s]) => s.kind));
    expect(kinds).toEqual(new Set(["limits", "extra", "status"]));
  });

  for (const [name, strip] of STRIP_SAMPLES) {
    it(name, async () => {
      await expect(renderStrip(strip)).toMatchFileSnapshot(`__snapshots__/strip/${name}.svg`);
    });
  }

  it.each(STRIP_SAMPLES)(
    "%s: 200 x 100, no font below 12 px, no filter or external resource",
    (_, s) => {
      const svg = renderStrip(s);
      expect(svg).toMatch(
        /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="200" height="100" viewBox="0 0 200 100">/,
      );
      expect(Math.min(...sizes(svg))).toBeGreaterThanOrEqual(STRIP_MIN_FONT);
      expect(svg).not.toMatch(/filter|@font-face|<image|href=|url\(/);
    },
  );

  it("the minimum font is 12 px", () => {
    expect(STRIP_MIN_FONT).toBe(12);
  });

  it("limits: both windows with label, percentage, reset time and pace marker", () => {
    const svg = renderStrip(sample("limits"));
    expect(textOf(svg, "vt-label-5h")).toBe("5h");
    expect(textOf(svg, "vt-label-week")).toBe("Week");
    expect(textOf(svg, "vt-pct-5h")).toBe("42");
    expect(textOf(svg, "vt-pct-week")).toBe("18");
    expect(textOf(svg, "vt-reset-5h")).toBe("2h 15m");
    expect(textOf(svg, "vt-reset-week")).toBe("3d 4h");
    expect(svg).toContain('id="vt-pace-5h"');
    expect(svg).toContain('id="vt-pace-week"');
    expect(svg).not.toContain("vt-ahead");
  });

  it("limits: ahead of plan shows the arrow in the level colour", () => {
    const svg = renderStrip(sample("limits-amber-ahead"));
    expect(svg).toMatch(
      /<g id="vt-ahead-glyph-5h" data-glyph="arrowUp"[^>]*><polygon[^>]*fill="#FFB524"/,
    );
  });

  it("limits: notes replace the reset time; 'As of' is a 12 px side text, 'Sign in' a 16 px state word", () => {
    const asOf = renderStrip(sample("limits-as-of"));
    expect(textOf(asOf, "vt-note-5h")).toBe("As of 13:30");
    expect(asOf).toMatch(/<text id="vt-note-5h"[^>]*font-size="12"/);
    // stale data shows no pace marker and no arrow
    expect(asOf).not.toContain("vt-pace");
    const signIn = renderStrip(sample("limits-sign-in"));
    expect(textOf(signIn, "vt-note-week")).toBe("Sign in");
    expect(signIn).toMatch(/<text id="vt-note-week"[^>]*font-size="16" font-weight="700"/);
    expect(textOf(renderStrip(sample("limits-no-window")), "vt-note-5h")).toBe("No window");
    const noData = renderStrip(sample("limits-no-data"));
    expect(textOf(noData, "vt-note-5h")).toBe("No data");
    expect(textOf(noData, "vt-pct-5h")).toBe("–");
  });

  it("extra: amount, limit and bar; notes and inactive states as on the key", () => {
    const svg = renderStrip(sample("extra"));
    expect(textOf(svg, "vt-label")).toBe("Extra");
    expect(textOf(svg, "vt-amount")).toBe("12.40");
    expect(textOf(svg, "vt-limit")).toBe("/ €50.00");
    expect(textOf(svg, "vt-pct")).toBe("25 %");
    expect(svg).toContain('id="vt-bar"');
    const asOf = renderStrip(sample("extra-as-of"));
    expect(textOf(asOf, "vt-note")).toBe("As of 13:00");
    expect(asOf).toMatch(/<text id="vt-note"[^>]*font-size="12"/);
    const off = renderStrip(sample("extra-disabled"));
    expect(textOf(off, "vt-amount")).toBe("off");
    expect(textOf(off, "vt-note")).toBe("Disabled");
    expect(off).not.toContain("vt-bar");
    expect(textOf(renderStrip(sample("extra-sign-in")), "vt-note")).toBe("Sign in");
    expect(textOf(renderStrip(sample("extra-no-limit")), "vt-limit")).toBe("No limit");
  });

  it("status: all ok is one summary; faulty sources are listed with symbol, label and word", () => {
    const ok = renderStrip(sample("status-ok"));
    expect(textOf(ok, "vt-status-summary")).toBe("Sources ok");
    expect(textOf(ok, "vt-status-count")).toBe("4 active");
    const bad = renderStrip(sample("status-bad"));
    expect(textOf(bad, "vt-status-label-WSL")).toBe("WSL");
    expect(textOf(bad, "vt-status-word-WSL")).toBe("down");
    expect(textOf(bad, "vt-status-word-LIM")).toBe("stale");
    expect(bad).not.toContain("vt-status-label-WIN");
    expect(textOf(bad, "vt-status-rest")).toBe("Others ok");
  });

  it("status: expanded lists every source; an alert adds a thick error frame 2 px inside", () => {
    const svg = renderStrip(sample("status-expanded-alert"));
    for (const src of ["WIN", "WSL", "REM", "LIM", "CI"])
      expect(textOf(svg, `vt-status-label-${src}`)).toBe(src);
    expect(textOf(svg, "vt-status-word-REM")).toBe("off");
    expect(textOf(svg, "vt-alert")).toBe("Port in use");
    const frame =
      /<rect id="vt-frame" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"[^>]*stroke-width="([\d.]+)"/.exec(
        svg,
      );
    const [x, y, w, h, sw] = (frame?.slice(1) ?? []).map(Number) as number[];
    const half = (sw ?? 0) / 2;
    expect([(x ?? 0) - half, (y ?? 0) - half]).toEqual([2, 2]);
    expect([(x ?? 0) + (w ?? 0) + half, (y ?? 0) + (h ?? 0) + half]).toEqual([198, 98]);
    expect(renderStrip(sample("status-expanded"))).not.toContain("vt-frame");
  });

  it("escapes every text", () => {
    const svg = renderStrip({
      kind: "status",
      rows: [{ source: "<&>", health: "missing" }],
      alert: "a<b",
    });
    expect(svg).not.toContain("<&>");
    expect(svg).toContain("&lt;&amp;&gt;");
    expect(svg).toContain("a&lt;b");
  });
});
